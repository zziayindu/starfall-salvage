// Starfall Salvage — keyboard and mouse input. One job: turn raw events
// into a small, testable state object the game loop reads each frame.
// Mouse moves the skiff directly; arrow keys / A / D steer it too.
// Space or click starts, R restarts after game over, P pauses, M mutes.
export function makeInput(canvas) {
  const keys = new Set();
  const state = {
    left: false,
    right: false,
    mouseX: null, // canvas coords, null until the mouse moves over the game
    pressedStart: false, // edge-triggered: consumed by the loop
    pressedRestart: false,
    pressedPause: false,
    pressedMute: false,
    pressedAny: false,
  };

  function toCanvasX(clientX) {
    const rect = canvas.getBoundingClientRect();
    return ((clientX - rect.left) / rect.width) * canvas.width;
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'ArrowLeft' || event.code === 'KeyA') state.left = true;
    if (event.code === 'ArrowRight' || event.code === 'KeyD') state.right = true;
    if (event.code === 'Space' || event.code === 'Enter') {
      state.pressedStart = true;
      state.pressedAny = true;
      event.preventDefault();
    }
    if (event.code === 'KeyR') {
      state.pressedRestart = true;
      state.pressedAny = true;
    }
    if (event.code === 'KeyP') state.pressedPause = true;
    if (event.code === 'KeyM') state.pressedMute = true;
    if (event.code === 'ArrowLeft' || event.code === 'ArrowRight') event.preventDefault();
  });

  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
    if (event.code === 'ArrowLeft' || event.code === 'KeyA') state.left = false;
    if (event.code === 'ArrowRight' || event.code === 'KeyD') state.right = false;
  });

  canvas.addEventListener('mousemove', (event) => {
    state.mouseX = toCanvasX(event.clientX);
  });

  canvas.addEventListener('mousedown', (event) => {
    state.mouseX = toCanvasX(event.clientX);
    state.pressedStart = true;
    state.pressedAny = true;
  });

  // Touch: drag steers the skiff, tap starts.
  canvas.addEventListener('touchmove', (event) => {
    if (event.touches.length > 0) state.mouseX = toCanvasX(event.touches[0].clientX);
    event.preventDefault();
  }, { passive: false });

  canvas.addEventListener('touchstart', (event) => {
    if (event.touches.length > 0) state.mouseX = toCanvasX(event.touches[0].clientX);
    state.pressedStart = true;
    state.pressedAny = true;
    event.preventDefault();
  }, { passive: false });

  return {
    state,
    // The loop calls this after reading the edge flags each frame.
    consumeEdges() {
      state.pressedStart = false;
      state.pressedRestart = false;
      state.pressedPause = false;
      state.pressedMute = false;
      state.pressedAny = false;
    },
  };
}
