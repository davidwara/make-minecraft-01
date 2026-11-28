// Keyboard and pointer-locked mouse. Held keys move and jump, mouse motion turns the head, holding
// left mines, right or F places, and one-shot presses (restart, pause, mute, keep playing) are
// queued as flags so a frame never misses one.
export const ACT = {
  RESTART: 1,
  PAUSE: 2,
  MUTE: 4,
  KEEP: 8,
};

export function createInput(canvas) {
  const held = new Set();
  const look = { dx: 0, dy: 0 };
  const state = { mine: false, placePressed: false, locked: false, started: false };
  let actions = 0;

  const down = (event) => {
    if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
    if (!event.repeat) {
      if (event.code === 'KeyR') actions |= ACT.RESTART;
      if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACT.PAUSE;
      if (event.code === 'KeyM') actions |= ACT.MUTE;
      if (event.code === 'KeyF') state.placePressed = true;
    }
    held.add(event.code);
  };
  const up = (event) => held.delete(event.code);

  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', () => { held.clear(); state.mine = false; });

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('mousedown', (event) => {
    if (event.button === 0) state.mine = true;
    if (event.button === 2) state.placePressed = true;
    state.started = true;
  });
  window.addEventListener('mouseup', (event) => {
    if (event.button === 0) state.mine = false;
  });
  window.addEventListener('mousemove', (event) => {
    if (!state.locked) return;
    look.dx += event.movementX;
    look.dy += event.movementY;
  });
  document.addEventListener('pointerlockchange', () => {
    state.locked = document.pointerLockElement === canvas;
    state.started = true;
  });

  return {
    state,
    requestLock() {
      if (document.pointerLockElement !== canvas) {
        const p = canvas.requestPointerLock?.();
        if (p && p.catch) p.catch(() => {});
      }
    },
    releaseLock() {
      if (document.pointerLockElement) document.exitPointerLock?.();
    },
    /** Movement intent in camera space: forward/strafe in [-1,1], jump and sprint flags. */
    intent() {
      const forward = (held.has('KeyW') || held.has('ArrowUp') ? 1 : 0) - (held.has('KeyS') || held.has('ArrowDown') ? 1 : 0);
      const strafe = (held.has('KeyD') || held.has('ArrowRight') ? 1 : 0) - (held.has('KeyA') || held.has('ArrowLeft') ? 1 : 0);
      return { forward, strafe, jump: held.has('Space'), sprint: held.has('ShiftLeft') || held.has('ShiftRight') };
    },
    takeLook() {
      const taken = { dx: look.dx, dy: look.dy };
      look.dx = 0;
      look.dy = 0;
      return taken;
    },
    takePlace() {
      const p = state.placePressed;
      state.placePressed = false;
      return p || held.has('KeyF');
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
