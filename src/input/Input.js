// Action-based input: gameplay code asks for actions ('jump', 'fire', 'moveX'), never raw keys.
// Bindings are data (BINDINGS) for keyboard/mouse and a standard-mapping gamepad, so presets and rebinding are
// table edits. Mouse look uses pointer lock; look deltas come out in degrees using a Source-style yaw constant
// (degrees per mouse count at sensitivity 1), which is how shooter sensitivities convert between games.
import * as THREE from 'three';
import { BINDINGS, LOOK } from './bindings.js';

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
    // the wheel: one notch = one press of 'WheelUp' / 'WheelDown' (trackpads: one per 60 px, at most every 90 ms)
    let wheel = 0, wheelAt = 0;
    dom.addEventListener('wheel', (e) => {
      if (!this.locked) return;
      e.preventDefault();
      wheel += e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY;
      const now = performance.now();
      if (Math.abs(wheel) < 60 || now - wheelAt < 90) return;
      const code = wheel > 0 ? 'WheelDown' : 'WheelUp';
      this._edge(code, true); this._edge(code, false);
      wheel = 0; wheelAt = now;
    }, { passive: false });
    this._mouse = new THREE.Vector2();
    this._edges = [];
  }

  _edge(code, isDown) { this._edges.push([code, isDown]); }

  _codesFor(action) {
    const out = [...(this.b.keyboard[action] ?? [])];
    for (const m of this.b.mouse[action] ?? []) out.push('M' + m);
    out.push(...(this.b.wheel?.[action] ?? []));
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
