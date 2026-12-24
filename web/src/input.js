// Unified keyboard / mouse / touch input.

const KEY_ACTIONS = {
  KeyR: 'reload',
  KeyE: 'interact',
  KeyQ: 'swap',
  Space: 'dash',
  KeyF: 'heal',
  KeyG: 'throw',
  KeyV: 'turret',
  KeyT: 'turret',
  KeyB: 'shop',
  KeyC: 'classPicker',
  Enter: 'startWave',
  NumpadEnter: 'startWave',
  Digit1: 'slot1',
  Digit2: 'slot2',
  Escape: 'pause',
  KeyP: 'pause',
};

export class Input {
  constructor() {
    this.enabled = false;
    this.touchMode = false;
    this.keys = new Set();
    this.pressed = new Set();
    this.mouse = { x: window.innerWidth / 2, y: window.innerHeight / 2, left: false, right: false, moved: false };
    this.touch = {
      moveX: 0,
      moveY: 0,
      aimX: 0,
      aimY: 0,
      aimActive: false,
      aimDir: 0,
      firing: false,
      useHeld: false,
      fireHeld: false,
    };
    this._bind();
  }

  _onKeyDown = (e) => {
    if (!this.enabled) return;
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    if (e.code === 'Space' || e.code === 'Tab') e.preventDefault();
    if (e.repeat) return;
    this.keys.add(e.code);
    const action = KEY_ACTIONS[e.code];
    if (action) this.pressed.add(action);
    if (e.code === 'Escape' || e.code === 'KeyP') this.pressed.add('pause');
  };

  _onKeyUp = (e) => {
    this.keys.delete(e.code);
  };

  _onMouseMove = (e) => {
    if (e.pointerType === 'touch') return;
    this.mouse.x = e.clientX;
    this.mouse.y = e.clientY;
    this.mouse.moved = true;
  };

  _onMouseDown = (e) => {
    if (!this.enabled) return;
    if (e.pointerType === 'touch') return;
    if (e.target && e.target.closest && e.target.closest('.ui-interactive, #shop-overlay, .overlay-screen')) return;
    if (e.button === 0) {
      this.mouse.left = true;
      this.pressed.add('fire');
    } else if (e.button === 2) {
      this.mouse.right = true;
      this.pressed.add('shove');
    }
  };

  _onMouseUp = (e) => {
    if (e.pointerType === 'touch') return;
    if (e.button === 0) this.mouse.left = false;
    if (e.button === 2) this.mouse.right = false;
  };

  _onContext = (e) => {
    if (this.enabled) e.preventDefault();
  };

  _onBlur = () => {
    this.keys.clear();
    this.mouse.left = false;
    this.mouse.right = false;
    this.touch.moveX = this.touch.moveY = 0;
    this.touch.aimX = this.touch.aimY = 0;
    this.touch.firing = false;
  };

  _bind() {
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('pointermove', this._onMouseMove, { passive: true });
    window.addEventListener('pointerdown', this._onMouseDown);
    window.addEventListener('pointerup', this._onMouseUp);
    window.addEventListener('pointercancel', this._onMouseUp);
    window.addEventListener('contextmenu', this._onContext);
    window.addEventListener('blur', this._onBlur);
  }

  dispose() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('pointermove', this._onMouseMove);
    window.removeEventListener('pointerdown', this._onMouseDown);
    window.removeEventListener('pointerup', this._onMouseUp);
    window.removeEventListener('pointercancel', this._onMouseUp);
    window.removeEventListener('contextmenu', this._onContext);
    window.removeEventListener('blur', this._onBlur);
  }

  setEnabled(on) {
    this.enabled = on;
    if (!on) this._onBlur();
  }

  setTouchMode(on) {
    this.touchMode = on;
  }

  press(action) {
    this.pressed.add(action);
  }

  wasPressed(action) {
    return this.pressed.has(action);
  }

  endFrame() {
    this.pressed.clear();
  }

  isDown(code) {
    return this.keys.has(code);
  }

  getMoveVector() {
    let x = 0;
    let y = 0;
    if (this.touchMode) {
      x = this.touch.moveX;
      y = this.touch.moveY;
    } else {
      if (this.isDown('KeyA') || this.isDown('ArrowLeft')) x -= 1;
      if (this.isDown('KeyD') || this.isDown('ArrowRight')) x += 1;
      if (this.isDown('KeyW') || this.isDown('ArrowUp')) y -= 1;
      if (this.isDown('KeyS') || this.isDown('ArrowDown')) y += 1;
    }
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    return { x, y, len: Math.min(1, len) };
  }

  isFiring() {
    if (this.touchMode) return this.touch.firing || this.touch.fireHeld;
    return this.mouse.left;
  }

  isShoving() {
    if (this.touchMode) return this.touch.shoveHeld === true;
    return this.mouse.right || this.pressed.has('shove');
  }

  isInteracting() {
    if (this.touchMode) return this.touch.useHeld || this.pressed.has('interact');
    return this.isDown('KeyE') || this.pressed.has('interact');
  }
}
