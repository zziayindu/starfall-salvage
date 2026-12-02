// Starfall Salvage — entry point. One job: own the game loop, the state
// machine (title → playing → paused → game over) and the deterministic
// screenshot mode (?shot=start|play|storm|end&seed=N) the maker uses to
// photograph real renders of the game itself.
import { CONFIG } from './config.js';
import { mulberry32, makeStars } from './random.js';
import { makeWorld } from './world.js';
import { makeRenderer } from './render.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';

const canvas = document.getElementById('game');
canvas.width = CONFIG.width;
canvas.height = CONFIG.height;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || '1') || 1;
const rng = mulberry32(seed * 7919 + 13);
const stars = makeStars(mulberry32(seed * 31 + 7), 130, CONFIG.width, CONFIG.height);

const { world, update, reset, spawnItem } = makeWorld(rng);
const renderer = makeRenderer(canvas, stars);
const input = makeInput(canvas);
const audio = makeAudio();

let screen = 'title'; // title | playing | paused | over
let lastTime = performance.now();
let shotDone = false;

// Shot-mode autopilot: steers the skiff toward the nearest falling shard
// or nova, so a photographed game plays the way a person would.
function autopilot() {
  let best = null;
  let bestY = -Infinity;
  for (const item of world.items) {
    if ((item.kind === 'shard' || item.kind === 'nova') && item.y > bestY) {
      best = item;
      bestY = item.y;
    }
  }
  if (!best) return null;
  return best.x;
}

// Deterministic scenes for screenshots: run the real simulation a fixed
// number of ticks from the seed, then freeze the frame.
function buildShotScene(kind) {
  reset();
  screen = 'playing';
  if (kind === 'start') {
    screen = 'title';
    // A few decorative shards drifting on the title screen.
    for (let i = 0; i < 6; i++) spawnItem(i % 3 === 0 ? 'shard' : undefined);
    // Let them fall a little so they sit mid-screen, not on the top edge.
    for (let i = 0; i < 210; i++) update(1 / 60, 0, null);
    // Keep the decoration low, clear of the title text.
    world.items = world.items.filter((item) => item.y > 380 && item.y < 520);
    // The drift above is only decoration: the title screen starts clean.
    world.score = 0;
    world.combo = 0;
    world.bestCombo = 0;
    world.shardsCaught = 0;
    world.novasCaught = 0;
    world.hull = CONFIG.maxHull;
    world.over = false;
    world.flash = 0;
    world.bannerTimer = 0;
    world.events.length = 0;
    return;
  }
  if (kind === 'storm') {
    // Fast-forward to wave 5, then play until the field is busy and freeze.
    let guard = 0;
    while (world.wave < 5 && !world.over && guard++ < 60 * 240) {
      world.resolved = 999;
      world.items = [];
      update(1 / 60, 0, autopilot());
    }
    for (let i = 0; i < 60 * 20 && !world.over; i++) {
      update(1 / 60, 0, autopilot());
      if (world.items.length >= 5 && world.combo >= 2) break;
    }
    screen = world.over ? 'over' : 'playing';
    // Keep the storm banner on the frozen frame: it is the readable sign
    // that this wave is a comet storm, not an ordinary wave.
    world.banner = `WAVE ${world.wave} — COMET STORM`;
    world.bannerTimer = 1.6;
    return;
  }
  const ticks = kind === 'end' ? 60 * 70 : 60 * 60;
  for (let i = 0; i < ticks; i++) {
    if (world.over) break;
    const steer = autopilot();
    // In 'end' scenes the autopilot sleeps: the skiff never moves, so the
    // game ends the honest way — scrap hits and novas detonate.
    update(1 / 60, 0, kind === 'end' ? null : steer);
    // In 'play' scenes freeze on a busy frame: several items falling,
    // a nova or power-up in view, a combo running, points on the board,
    // past the first wave.
    const hasSpecial = world.items.some((item) => item.kind === 'nova' || item.kind === 'magnet' || item.kind === 'shield');
    if (kind === 'play' && world.wave >= 2 && world.items.length >= 4 && hasSpecial && world.score > 800 && world.combo >= 2) break;
  }
  if (kind === 'end' && !world.over) {
    // The seed still left the skiff alive: finish it deterministically by
    // parking scrap on the skiff until the hull is gone.
    let guard = 0;
    while (!world.over && guard++ < 600) {
      world.items.push({
        kind: 'scrap', x: world.skiffX, y: CONFIG.skiffY - 10, vy: 60, vx: 0,
        r: 16, spin: 0, spinSpeed: 0, wobble: 0,
      });
      update(1 / 60, 0, null);
    }
  }
  screen = world.over ? 'over' : 'playing';
  world.bannerTimer = 0; // a frozen frame shows no mid-fade banner ghost
}

function playEvents() {
  for (const event of world.events) {
    if (event === 'catch') audio.catchShard(world.combo);
    else if (event === 'nova') audio.catchNova();
    else if (event === 'powerup') audio.powerup();
    else if (event === 'hit') audio.hit();
    else if (event === 'boom') audio.novaBoom();
    else if (event === 'clear' || event === 'wave') audio.waveClear();
    else if (event === 'over') audio.gameOver();
  }
  world.events.length = 0;
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const st = input.state;

  if (st.pressedMute) audio.toggleMute();
  if (screen === 'title' && st.pressedStart) {
    audio.unlock();
    reset();
    screen = 'playing';
  } else if (screen === 'playing') {
    if (st.pressedPause) {
      screen = 'paused';
    } else {
      const steer = (st.left ? -1 : 0) + (st.right ? 1 : 0);
      update(dt, steer, st.mouseX);
      playEvents();
      if (world.over) screen = 'over';
    }
  } else if (screen === 'paused' && st.pressedPause) {
    screen = 'playing';
  } else if (screen === 'over' && (st.pressedRestart || st.pressedStart)) {
    audio.unlock();
    reset();
    screen = 'playing';
  }
  input.consumeEdges();

  const t = now / 1000;
  if (screen === 'title') renderer.drawTitle(world, t);
  else if (screen === 'paused') renderer.drawPaused(world);
  else if (screen === 'over') renderer.drawGameOver(world);
  else renderer.drawWorld(world, t);

  if (shot && !shotDone) {
    shotDone = true;
    window.__shotReady = true;
  }
  requestAnimationFrame(frame);
}

// Debug hook for the screenshot driver and the playtest: read-only state.
window.__debug = () => ({
  screen,
  score: world.score,
  hull: world.hull,
  wave: world.wave,
  combo: world.combo,
  bestCombo: world.bestCombo,
  items: world.items.length,
  shardsCaught: world.shardsCaught,
  novasCaught: world.novasCaught,
  over: world.over,
  overReason: world.overReason,
});

if (shot) {
  buildShotScene(shot);
  // Render the frozen scene twice so fonts and the first frame settle.
  renderer.drawWorld(world, 0);
  if (screen === 'title') renderer.drawTitle(world, 0);
  else if (screen === 'over') renderer.drawGameOver(world);
  window.__shotReady = true;
} else {
  requestAnimationFrame(frame);
}
