// Unified keyboard / mouse / touch / gamepad input for one or two local players.

const P1_ACTIONS = {
  KeyR: 'reload',
  KeyE: 'interact',
  KeyQ: 'swap',
  Space: 'dash',
  KeyF: 'heal',
  KeyG: 'throw',
  KeyM: 'molotov',
  KeyV: 'turret',
  KeyT: 'trap',
  KeyB: 'shop',
  KeyC: 'classPicker',
  KeyX: 'order',
  Enter: 'startWave',
  NumpadEnter: 'startWave',
  Digit1: 'slot1',
  Digit2: 'slot2',
  Escape: 'pause',
  KeyP: 'pause',
};

const P2_ACTIONS = {
  Slash: ['interact', 'shop'],
  Period: ['reload'],
  Comma: ['swap'],
  ControlRight: ['dash'],
  Semicolon: ['trap'],
  Quote: ['molotov'],
};

function makeTouchState() {
  return {
    moveX: 0,
    moveY: 0,
    aimX: 0,
    aimY: 0,
    aimActive: false,
    aimDir: 0,
    firing: false,
    useHeld: false,
    fireHeld: false,
    shoveHeld: false,
  };
}

function makePadState() {
  return {
    padIndex: -1,
    moveX: 0,
    moveY: 0,
    aimX: 0,
    aimY: 0,
    aimActive: false,
    firing: false,
    interactHeld: false,
    trapHeld: false,
    molotovHeld: false,
    buttons: [false, false, false, false],
  };
}

function resetPadState(st) {
  st.padIndex = -1;
  st.moveX = 0;
  st.moveY = 0;
  st.aimX = 0;
  st.aimY = 0;
  st.aimActive = false;
  st.firing = false;
  st.interactHeld = false;
  st.trapHeld = false;
  st.molotovHeld = false;
  st.buttons = [false, false, false, false];
}

export class Input {
  constructor() {
    this.enabled = false;
    this.touchMode = false;
    this.coop = false;
    this.keys = new Set();
    this.pressedSets = [new Set(), new Set()];
    this.pressed = this.pressedSets[0];
    this.mouse = { x: window.innerWidth / 2, y: window.innerHeight / 2, left: false, right: false, moved: false };
    this.touchStates = [makeTouchState(), makeTouchState()];
    this.touch = this.touchStates[0];
    this.padStates = [makePadState(), makePadState()];
    this._bind();
  }

  _onKeyDown = (e) => {
    if (!this.enabled) return;
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    if (e.code === 'Space' || e.code === 'Tab' || e.code.startsWith('Arrow')) e.preventDefault();
    if (e.repeat) return;
    this.keys.add(e.code);
    const action = P1_ACTIONS[e.code];
    if (action) this.pressedSets[0].add(action);
    if (this.coop) {
      const p2 = P2_ACTIONS[e.code];
      if (p2) for (const a of p2) this.pressedSets[1].add(a);
    }
    if (e.code === 'Escape' || e.code === 'KeyP') this.pressedSets[0].add('pause');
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
      this.pressedSets[0].add('fire');
    } else if (e.button === 2) {
      this.mouse.right = true;
      this.pressedSets[0].add('shove');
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
    this.resetTouch();
    for (const st of this.padStates) resetPadState(st);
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

  setCoop(on) {
    const next = !!on;
    if (this.coop === next) return;
    this.coop = next;
    this.endFrame();
    for (const st of this.padStates) resetPadState(st);
  }

  resetTouch() {
    for (const t of this.touchStates) {
      t.moveX = 0;
      t.moveY = 0;
      t.aimX = 0;
      t.aimY = 0;
      t.aimActive = false;
      t.aimDir = 0;
      t.firing = false;
      t.useHeld = false;
      t.fireHeld = false;
      t.shoveHeld = false;
    }
  }

  getTouchState(playerIndex = 0) {
    return this.touchStates[playerIndex] || this.touchStates[0];
  }

  // Poll connected gamepads (standard mapping) and fill per-player pad states.
  poll() {
    if (!this.enabled) return;
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return;
    let list;
    try {
      list = navigator.getGamepads() || [];
    } catch (err) {
      return;
    }
    const connected = [];
    for (let i = 0; i < list.length; i++) {
      const gp = list[i];
      if (!gp || gp.connected === false) continue;
      if (!gp.axes && !gp.buttons) continue;
      connected.push({ gp, index: typeof gp.index === 'number' ? gp.index : i });
    }
    connected.sort((a, b) => a.index - b.index);
    const pick = [null, null];
    if (this.coop) {
      if (connected.length >= 2) {
        pick[0] = connected[0];
        pick[1] = connected[1];
      } else if (connected.length === 1) {
        // One controller in co-op drives Player 2; Player 1 keeps keyboard + mouse.
        pick[1] = connected[0];
      }
    } else if (connected.length >= 1) {
      pick[0] = connected[0];
    }
    const dead = 0.2;
    const dz = (v) => (Math.abs(v) < dead ? 0 : v);
    for (let pi = 0; pi < 2; pi++) {
      const st = this.padStates[pi];
      const entry = pick[pi];
      if (!entry) {
        if (st.padIndex !== -1) resetPadState(st);
        continue;
      }
      const gp = entry.gp;
      const axes = gp.axes || [];
      const buttons = gp.buttons || [];
      let mx = dz(axes[0] || 0);
      let my = dz(axes[1] || 0);
      const lm = Math.hypot(mx, my);
      if (lm > 1) {
        mx /= lm;
        my /= lm;
      }
      const ax = dz(axes[2] || 0);
      const ay = dz(axes[3] || 0);
      const am = Math.hypot(ax, ay);
      st.moveX = mx;
      st.moveY = my;
      st.aimX = ax;
      st.aimY = ay;
      st.aimActive = am > 0.28;
      const trig = buttons[7];
      const triggerVal = trig ? (trig.pressed ? 1 : trig.value || 0) : 0;
      st.firing = triggerVal > 0.35;
      const isDown = (i) => {
        const b = buttons[i];
        if (!b) return false;
        return !!(b.pressed || (b.value || 0) > 0.5);
      };
      const cur = [isDown(0), isDown(1), isDown(2), isDown(3)];
      const trapDown = isDown(4);
      const molotovDown = isDown(5);
      st.interactHeld = cur[0];
      if (st.padIndex !== entry.index) {
        // Fresh connection: adopt current buttons without firing stale edges.
        st.buttons = cur;
        st.trapHeld = trapDown;
        st.molotovHeld = molotovDown;
      } else {
        if (cur[0] && !st.buttons[0]) {
          this.pressedSets[pi].add('interact');
          this.pressedSets[pi].add('shop');
        }
        if (cur[1] && !st.buttons[1]) this.pressedSets[pi].add('dash');
        if (cur[2] && !st.buttons[2]) this.pressedSets[pi].add('swap');
        if (cur[3] && !st.buttons[3]) this.pressedSets[pi].add('reload');
        if (trapDown && !st.trapHeld) this.pressedSets[pi].add('trap');
        if (molotovDown && !st.molotovHeld) this.pressedSets[pi].add('molotov');
        st.buttons = cur;
        st.trapHeld = trapDown;
        st.molotovHeld = molotovDown;
      }
      st.padIndex = entry.index;
    }
  }

  usesGamepad(playerIndex = 0) {
    return this.padStates[playerIndex]?.padIndex !== -1;
  }

  press(action, playerIndex = 0) {
    const set = this.pressedSets[playerIndex] || this.pressedSets[0];
    set.add(action);
  }

  wasPressed(action, playerIndex = 0) {
    const set = this.pressedSets[playerIndex] || this.pressedSets[0];
    return set.has(action);
  }

  endFrame() {
    this.pressedSets[0].clear();
    this.pressedSets[1].clear();
  }

  isDown(code) {
    return this.keys.has(code);
  }

  getMoveVector(playerIndex = 0) {
    const idx = playerIndex === 1 ? 1 : 0;
    const t = this.touchStates[idx];
    const pad = this.padStates[idx];
    let x = 0;
    let y = 0;
    if (idx === 0) {
      if (this.isDown('KeyA') || (!this.coop && this.isDown('ArrowLeft'))) x -= 1;
      if (this.isDown('KeyD') || (!this.coop && this.isDown('ArrowRight'))) x += 1;
      if (this.isDown('KeyW') || (!this.coop && this.isDown('ArrowUp'))) y -= 1;
      if (this.isDown('KeyS') || (!this.coop && this.isDown('ArrowDown'))) y += 1;
    } else {
      if (this.isDown('ArrowLeft')) x -= 1;
      if (this.isDown('ArrowRight')) x += 1;
      if (this.isDown('ArrowUp')) y -= 1;
      if (this.isDown('ArrowDown')) y += 1;
    }
    const tMag = Math.hypot(t.moveX, t.moveY);
    const padMag = pad.padIndex !== -1 ? Math.hypot(pad.moveX, pad.moveY) : 0;
    if (padMag > 0.05) {
      x = pad.moveX;
      y = pad.moveY;
    } else if (this.touchMode && tMag > 0.05) {
      x = t.moveX;
      y = t.moveY;
    } else if (this.touchMode && !this.coop && idx === 0) {
      x = 0;
      y = 0;
    }
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    return { x, y, len: Math.min(1, len) };
  }

  isFiring(playerIndex = 0) {
    const idx = playerIndex === 1 ? 1 : 0;
    const t = this.touchStates[idx];
    if (t.firing || t.fireHeld) return true;
    const pad = this.padStates[idx];
    if (pad.padIndex !== -1 && pad.firing) return true;
    if (idx === 0 && this.mouse.left) return true;
    if (idx === 1 && this.keys.has('ShiftRight')) return true;
    return false;
  }

  isShoving(playerIndex = 0) {
    const idx = playerIndex === 1 ? 1 : 0;
    if (this.touchStates[idx].shoveHeld === true) return true;
    if (this.pressedSets[idx].has('shove')) return true;
    return idx === 0 && this.mouse.right;
  }

  isInteracting(playerIndex = 0) {
    const idx = playerIndex === 1 ? 1 : 0;
    if (this.touchStates[idx].useHeld) return true;
    const pad = this.padStates[idx];
    if (pad.padIndex !== -1 && pad.interactHeld) return true;
    if (this.pressedSets[idx].has('interact')) return true;
    if (idx === 0 && this.keys.has('KeyE')) return true;
    if (idx === 1 && this.keys.has('Slash')) return true;
    return false;
  }

  getAimInfo(playerIndex = 0) {
    const idx = playerIndex === 1 ? 1 : 0;
    const pad = this.padStates[idx];
    if (pad.padIndex !== -1 && pad.aimActive) {
      return { type: 'stick', angle: Math.atan2(pad.aimY, pad.aimX), active: true };
    }
    if (idx === 0) {
      if (this.touchMode) return { type: 'touch', touch: this.touchStates[0] };
      return { type: 'mouse', x: this.mouse.x, y: this.mouse.y };
    }
    if (this.touchMode) {
      const t = this.touchStates[1];
      if (Math.hypot(t.aimX, t.aimY) > 0.18 || t.aimActive) return { type: 'touch', touch: t };
    }
    return { type: 'auto' };
  }
}
