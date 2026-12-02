// Starfall Salvage — synthesised sound effects. One job: every beep and
// thud, made with WebAudio oscillators, no audio files, no network.
// The context is created lazily on the first user gesture; headless or
// muted environments simply stay silent instead of throwing.
export function makeAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, gain, slideTo) {
    if (muted) return;
    const ac = ensure();
    if (!ac || ac.state === 'suspended') return;
    try {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ac.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
      g.gain.setValueAtTime(gain, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + dur);
    } catch {
      // Sound is garnish; a failure here must never break the game.
    }
  }

  return {
    unlock() {
      const ac = ensure();
      if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
    },
    catchShard(combo) {
      const base = 520 + Math.min(combo, 5) * 60;
      tone(base, 0.09, 'sine', 0.12, base * 1.5);
    },
    catchNova() {
      tone(880, 0.16, 'triangle', 0.14, 1760);
      tone(1320, 0.12, 'sine', 0.08, 1760);
    },
    powerup() {
      tone(392, 0.1, 'square', 0.07, 523);
      tone(523, 0.14, 'square', 0.07, 784);
    },
    hit() {
      tone(160, 0.22, 'sawtooth', 0.16, 60);
    },
    novaBoom() {
      tone(220, 0.4, 'sawtooth', 0.18, 40);
    },
    waveClear() {
      tone(523, 0.1, 'triangle', 0.12);
      tone(659, 0.1, 'triangle', 0.12);
      tone(784, 0.18, 'triangle', 0.12);
    },
    gameOver() {
      tone(392, 0.25, 'triangle', 0.12, 330);
      tone(330, 0.25, 'triangle', 0.12, 262);
      tone(262, 0.45, 'triangle', 0.12, 196);
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
  };
}
