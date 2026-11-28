// Keyboard, mouse and pointer-lock input. Everything funnels into a plain
// controls object plus callbacks the game subscribes to.

export class Input {
  constructor(canvas, handlers = {}) {
    this.canvas = canvas;
    this.handlers = handlers;
    this.keys = new Set();
    this.controls = { forward: false, back: false, left: false, right: false, jump: false, sprint: false };
    this.locked = false;
    this.enabled = true;
    this.mouse = { left: false, right: false };

    this.onKeyDown = this.onKeyDown.bind(this);
    this.onKeyUp = this.onKeyUp.bind(this);
    this.onMouseMove = this.onMouseMove.bind(this);
    this.onMouseDown = this.onMouseDown.bind(this);
    this.onMouseUp = this.onMouseUp.bind(this);
    this.onPointerLockChange = this.onPointerLockChange.bind(this);
    this.onContextMenu = (e) => e.preventDefault();

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('contextmenu', this.onContextMenu);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
  }

  requestLock() {
    if (this.locked) return;
    const p = this.canvas.requestPointerLock && this.canvas.requestPointerLock();
    if (p && p.catch) p.catch(() => {});
  }

  releaseLock() {
    if (document.exitPointerLock) document.exitPointerLock();
  }

  onPointerLockChange() {
    this.locked = document.pointerLockElement === this.canvas;
    if (!this.locked) {
      this.keys.clear();
      this.refreshControls();
    }
    if (this.handlers.onLockChange) this.handlers.onLockChange(this.locked);
  }

  onKeyDown(e) {
    if (!this.enabled) return;
    const code = e.code;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(code)) {
      e.preventDefault();
    }
    if (e.repeat) return;
    this.keys.add(code);

    if (code === 'KeyM' && this.handlers.onMute) this.handlers.onMute();
    if (code === 'KeyF' && this.handlers.onPlace) this.handlers.onPlace();
    if (code === 'Enter' && this.handlers.onEnter) this.handlers.onEnter();
    if (code === 'Escape' && this.handlers.onEscape) this.handlers.onEscape();
    if (code === 'KeyR' && this.handlers.onRestart) this.handlers.onRestart();
    this.refreshControls();
  }

  onKeyUp(e) {
    this.keys.delete(e.code);
    this.refreshControls();
  }

  refreshControls() {
    const k = this.keys;
    const c = this.controls;
    c.forward = k.has('KeyW') || k.has('ArrowUp');
    c.back = k.has('KeyS') || k.has('ArrowDown');
    c.left = k.has('KeyA') || k.has('ArrowLeft');
    c.right = k.has('KeyD') || k.has('ArrowRight');
    c.jump = k.has('Space');
    c.sprint = k.has('ShiftLeft') || k.has('ShiftRight');
  }

  onMouseMove(e) {
    if (!this.locked || !this.enabled) return;
    if (this.handlers.onLook) this.handlers.onLook(e.movementX || 0, e.movementY || 0);
  }

  onMouseDown(e) {
    if (!this.enabled) return;
    if (e.target !== this.canvas) return;
    if (e.button === 0) {
      this.mouse.left = true;
      if (this.handlers.onMine) this.handlers.onMine();
    } else if (e.button === 2) {
      this.mouse.right = true;
      if (this.handlers.onPlace) this.handlers.onPlace();
    } else if (e.button === 1) {
      if (this.handlers.onPick) this.handlers.onPick();
    }
  }

  onMouseUp(e) {
    if (e.button === 0) this.mouse.left = false;
    if (e.button === 2) this.mouse.right = false;
  }

  /** Held mouse buttons repeat at a steady rate while playing. */
  repeat(dt, mineRate, placeRate) {
    if (!this.locked || !this.enabled) return;
    this.mineTimer = (this.mineTimer || 0) + dt;
    this.placeTimer = (this.placeTimer || 0) + dt;
    if (this.mouse.left && this.mineTimer > mineRate) {
      this.mineTimer = 0;
      if (this.handlers.onMine) this.handlers.onMine();
    }
    if (this.mouse.right && this.placeTimer > placeRate) {
      this.placeTimer = 0;
      if (this.handlers.onPlace) this.handlers.onPlace();
    }
  }
}
