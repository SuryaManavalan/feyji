// Action-based input: gameplay code asks for actions ('jump', 'fire', 'moveX'), never raw keys.
// Bindings are data (BINDINGS) for keyboard/mouse and a standard-mapping gamepad, so presets and rebinding are
// table edits. Mouse look uses pointer lock; look deltas come out in degrees using a Source-style yaw constant
// (degrees per mouse count at sensitivity 1), which is how shooter sensitivities convert between games.
import * as THREE from 'three';

// buttons: hold/press actions; axes: [negative, positive] key pairs; gamepad indices are the W3C standard mapping
export const BINDINGS = {
  keyboard: {
    jump: ['Space'], sprint: ['ShiftLeft'], crouch: ['ControlLeft', 'KeyC'], reload: ['KeyR'], interact: ['KeyE'],
    slot1: ['Digit1'], slot2: ['Digit2'], slot3: ['Digit3'], slot4: ['Digit4'], slot5: ['Digit5'], slot6: ['Digit6'],
    nextWeapon: ['KeyQ'], map: ['KeyM'], inventory: ['Tab', 'KeyI'], emote: ['KeyB'],
    freelook: ['AltLeft'], shoulder: ['KeyV'],
    debugShading: ['KeyT'], debugOutline: ['KeyO'],
  },
  mouse: { fire: [0], aim: [2] },               // 0 left, 1 middle, 2 right
  axes: { moveX: [['KeyA'], ['KeyD']], moveY: [['KeyS'], ['KeyW']] },
  gamepad: {
    jump: [0], crouch: [11], sprint: [10], reload: [2], interact: [2], fire: [7], aim: [6],
    nextWeapon: [5], prevWeapon: [4], map: [8], inventory: [9], shoulder: [13], emote: [12],
  },
  gamepadAxes: { moveX: 0, moveY: 1, lookX: 2, lookY: 3 },
};

export const LOOK = {
  yawDegPerCount: 0.5555,        // degrees per mouse count at 100% (community-measured 0.005555 deg / count / %)
  mouseSens: 0.08,               // X sensitivity
  mouseSensY: 0.08,
  aimSensMul: 0.5,               // ADS / targeting multiplier (Lyra halves it)
  invertY: false,
  padDeadzone: 0.25,             // Lyra stick deadzone
  padLookDegPerSec: 300,         // full stick deflection
  padLookExponent: 2.0,          // response curve
};

export class Input {
  constructor(dom, bindings = BINDINGS) {
    this.dom = dom; this.b = bindings;
    this.keys = new Set(); this.mouseButtons = new Set();
    this.pressedNow = new Set(); this.releasedNow = new Set();
    this.lookDelta = new THREE.Vector2();     // degrees this frame (+x right, +y up)
    this.locked = false;
    this.padPrev = [];
    this.source = 'keyboard';                 // last used device: 'keyboard' | 'gamepad'
    const down = (set, code) => { if (!set.has(code)) this._edge(code, true); set.add(code); };
    const up = (set, code) => { set.delete(code); this._edge(code, false); };
    addEventListener('keydown', (e) => {
      if (e.code === 'Tab' || (this.locked && e.code.startsWith('Alt'))) e.preventDefault();
      if (!e.repeat) down(this.keys, e.code);
      this.source = 'keyboard';
    });
    addEventListener('keyup', (e) => up(this.keys, e.code));
    dom.addEventListener('mousedown', (e) => {
      if (!this.locked) { dom.requestPointerLock?.(); return; }
      down(this.mouseButtons, 'M' + e.button); this.source = 'keyboard';
    });
    addEventListener('mouseup', (e) => up(this.mouseButtons, 'M' + e.button));
    dom.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === dom; });
    addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      this._mouse.x += e.movementX; this._mouse.y += e.movementY;
    });
    addEventListener('blur', () => { this.keys.clear(); this.mouseButtons.clear(); });
    this._mouse = new THREE.Vector2();
    this._edges = [];
  }

  _edge(code, isDown) { this._edges.push([code, isDown]); }

  _codesFor(action) {
    const out = [...(this.b.keyboard[action] ?? [])];
    for (const m of this.b.mouse[action] ?? []) out.push('M' + m);
    return out;
  }

  // call once per frame before gameplay reads; aiming: whether ADS multiplier applies
  update(dt, aiming = false) {
    this.pressedNow.clear(); this.releasedNow.clear();
    for (const [code, isDown] of this._edges) (isDown ? this.pressedNow : this.releasedNow).add(code);
    this._edges.length = 0;
    const L = LOOK, mul = aiming ? L.aimSensMul : 1;
    this.lookDelta.set(this._mouse.x * L.yawDegPerCount * L.mouseSens * mul,
      -this._mouse.y * L.yawDegPerCount * L.mouseSensY * mul * (L.invertY ? -1 : 1));
    this._mouse.set(0, 0);
    // gamepad
    this.pad = navigator.getGamepads?.().find((g) => g && g.mapping === 'standard') ?? null;
    if (this.pad) {
      const p = this.pad, ax = this.b.gamepadAxes;
      const btn = p.buttons.map((b) => b.pressed);
      btn.forEach((v, i) => {
        if (v && !this.padPrev[i]) { this.pressedNow.add('P' + i); this.source = 'gamepad'; }
        if (!v && this.padPrev[i]) this.releasedNow.add('P' + i);
      });
      this.padPrev = btn;
      const lx = this._dz(p.axes[ax.lookX]), ly = this._dz(p.axes[ax.lookY]);
      if (lx || ly) {
        this.source = 'gamepad';
        const curve = (v) => Math.sign(v) * Math.abs(v) ** L.padLookExponent;
        this.lookDelta.x += curve(lx) * L.padLookDegPerSec * dt * mul;
        this.lookDelta.y -= curve(ly) * L.padLookDegPerSec * dt * mul * (L.invertY ? -1 : 1);
      }
    }
  }

  _dz(v) { const d = LOOK.padDeadzone; return Math.abs(v ?? 0) < d ? 0 : (v - Math.sign(v) * d) / (1 - d); }

  // held
  down(action) {
    for (const c of this._codesFor(action)) if (this.keys.has(c) || this.mouseButtons.has(c)) return true;
    for (const i of this.b.gamepad[action] ?? []) if (this.pad?.buttons[i]?.pressed) return true;
    return false;
  }
  // went down this frame
  pressed(action) {
    for (const c of this._codesFor(action)) if (this.pressedNow.has(c)) return true;
    for (const i of this.b.gamepad[action] ?? []) if (this.pressedNow.has('P' + i)) return true;
    return false;
  }
  released(action) {
    for (const c of this._codesFor(action)) if (this.releasedNow.has(c)) return true;
    for (const i of this.b.gamepad[action] ?? []) if (this.releasedNow.has('P' + i)) return true;
    return false;
  }
  // -1..1
  axis(name) {
    const [neg, pos] = this.b.axes[name] ?? [[], []];
    let v = (pos.some((c) => this.keys.has(c)) ? 1 : 0) - (neg.some((c) => this.keys.has(c)) ? 1 : 0);
    const gi = this.b.gamepadAxes[name];
    if (this.pad && gi != null) {
      const g = this._dz(this.pad.axes[gi]) * (name === 'moveY' ? -1 : 1);
      if (Math.abs(g) > Math.abs(v)) v = g;
    }
    return v;
  }
}
