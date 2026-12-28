// Options menu (ui): opens when the mouse is released (Esc) and pauses the simulation while open (game.loop.paused);
// the title (ui/title) opens the same panel for its Settings and Controls. Two tabs:
//   Controls   every control, read from the bindings tables (input/bindings.js), so rebinding later shows here
//   Settings   ui/settings.js: sensitivity, fov, sprint / crouch modes, HUD and camera-feel switches (kept)
// Buttons: Resume (locks the mouse again); on an island also Restart and Return to the ship, which ask once more because
// what was done there is lost (`leave`: {restart(), ship()}, set by main.js). The key-hint line that used to sit
// in the corner is folded away; the status text stays. Builds its own DOM and styles.
import { BINDINGS } from '../input/bindings.js';
import { SETTINGS, load, save, apply } from './settings.js';

const CSS = `
#hud > b, #hud { font-size: 0; } #hud #state { font-size: 12px; opacity: .75; }
#menu-hint { position: fixed; right: 14px; top: 12px; font: 12px Georgia, serif; color: #f3e6cf; opacity: .7; pointer-events: none;
  text-shadow: 0 1px 2px #000; }
#menu { position: fixed; inset: 0; display: none; align-items: center; justify-content: center; z-index: 9;
  background: #0b0806b3; font-family: Georgia, serif; color: #f6e8c8; }
#menu.show { display: flex; }
#menu .panel { width: 520px; max-height: 86vh; overflow: auto; padding: 22px 28px; background: #2a1d14f2;
  border: 2px solid #c9a46a; box-shadow: 0 0 0 4px #2a1d14, 0 0 0 5px #c9a46a66, 0 12px 40px #000c; }
#menu h1 { margin: 0 0 12px; font-size: 26px; color: #ffd38a; text-align: center; letter-spacing: .04em; }
#menu .tabs { display: flex; gap: 6px; justify-content: center; margin-bottom: 14px; }
#menu .tabs button { background: none; border: 0; border-bottom: 2px solid transparent; color: #c9b38a; font: 600 15px Georgia, serif; padding: 4px 10px; cursor: pointer; }
#menu .tabs button.on { color: #ffd38a; border-color: #ffd38a; }
#menu table { width: 100%; border-collapse: collapse; font-size: 14px; }
#menu td { padding: 5px 4px; border-bottom: 1px solid #ffffff12; vertical-align: middle; }
#menu td:first-child { color: #e8cfa0; } #menu td:last-child { text-align: right; }
#menu kbd { display: inline-block; min-width: 18px; padding: 1px 6px; margin-left: 4px; text-align: center; font: 600 12px/18px system-ui, sans-serif;
  color: #2a1d14; background: #f1dcb0; border-radius: 3px; box-shadow: 0 2px 0 #8a6a3c; }
#menu input[type=range] { width: 170px; vertical-align: middle; accent-color: #d9a85a; }
#menu .val { display: inline-block; width: 44px; text-align: right; color: #fff3d6; }
#menu .seg button { font: 13px Georgia, serif; padding: 3px 10px; margin-left: 3px; cursor: pointer; color: #f6e8c8; background: #3d2c1e; border: 1px solid #1a120c; }
#menu .seg button.on { background: linear-gradient(#ffe0a0, #d9a85a); color: #2a1d14; }
#menu .actions { display: flex; justify-content: center; gap: 10px; margin-top: 18px; }
#menu .actions button { font: 600 15px Georgia, serif; padding: 9px 22px; cursor: pointer; color: #2a1d14;
  background: linear-gradient(#ffe0a0, #d9a85a); border: 1px solid #6b4a24; box-shadow: 0 2px 0 #6b4a24; }
#menu .warn { margin: 12px 0 0; text-align: center; font-size: 14px; color: #ffb08a; }
#menu .actions button.alt { background: linear-gradient(#5a4330, #3d2c1e); color: #f6e8c8; border-color: #1a120c; }
`;

// what's shown in the Controls tab: [label, action ids (keyboard/mouse/axes) | literal keys]
const CONTROLS = [
  ['Move', { axes: ['moveY', 'moveX'] }], ['Look', { text: ['Mouse'] }], ['Attack / shoot (hold to draw)', 'fire'], ['Aim', 'aim'], ['Block (just in time: parry)', 'block'],
  ['Jump, climb, vault', 'jump'], ['Sprint', 'sprint'], ['Crouch (slide while sprinting)', 'crouch'],
  ['Weapons', { actions: ['slot1', 'slot7'], text: ['Mouse wheel'], join: 'nextWeapon' }], ['Swap shoulder', 'shoulder'], ['Talk', 'interact'],
  ['Drag a loose stone', { text: ['Hold LMB', 'empty hands'] }], ['Menu', { text: ['Esc'] }], ['Full screen (Ctrl can\'t close the page)', { text: ['F11'] }],
];
const pretty = (c) => c.replace(/^Key/, '').replace(/^Digit/, '').replace('ShiftLeft', 'Shift').replace('ControlLeft', 'Ctrl')
  .replace('AltLeft', 'Alt').replace(/^M0$/, 'LMB').replace(/^M1$/, 'MMB').replace(/^M2$/, 'RMB').replace(/^M[34]$/, 'Side button');
function keysFor(spec) {
  const B = BINDINGS, codes = (a) => [...(B.keyboard[a] ?? []), ...(B.mouse[a] ?? []).map((m) => 'M' + m)].map(pretty);
  if (typeof spec === 'string') return codes(spec);
  const out = [];
  if (spec.axes) for (const ax of spec.axes) for (const side of B.axes[ax] ?? []) out.push(...side.map(pretty));
  if (spec.actions) out.push(`${codes(spec.actions[0])[0]}-${codes(spec.actions[1])[0]}`);
  if (spec.join) out.push(...codes(spec.join));
  return [...out, ...(spec.text ?? [])];
}

export class OptionsMenu {
  phase = 'ui';
  init(game) {
    this.game = game;
    document.head.appendChild(Object.assign(document.createElement('style'), { textContent: CSS }));
    this.hint = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'menu-hint', textContent: 'Esc: menu' }));
    this.el = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'menu' }));
    this.values = load(); this.tab = 'controls'; this.applied = false;
    this.el.addEventListener('click', (e) => this.click(e));
    this.el.addEventListener('input', (e) => this.change(e));
    const input = game.service('input');
    document.addEventListener('pointerlockchange', () => {
      if (game.services.title || game.services.curtain?.on || game.services.shop?.on) return;                     // not in the game yet
      if (document.pointerLockElement) this.close();
      else if (!document.getElementById('endscreen')?.classList.contains('show')) this.open('Paused');
    });
    this.input = input;
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && this.shown && this.title && this.fromTitle) { this.close(); e.stopImmediatePropagation(); } }, true);
  }
  get shown() { return this.el.classList.contains('show'); }
  open(title, resume = 'Resume', { tab = this.tab } = {}) {
    this.title = title; this.resumeLabel = resume; this.tab = tab; this.sure = null; this.fromTitle = !!this.game.services.title;
    this.render(); this.el.classList.add('show'); this.game.loop.paused = true;
  }
  close() { this.el.classList.remove('show'); this.game.loop.paused = false; }
  render() {
    const tab = (id, label) => `<button data-tab="${id}" class="${this.tab === id ? 'on' : ''}">${label}</button>`;
    let body = '';
    if (this.tab === 'controls') {
      body = `<table>${CONTROLS.map(([label, spec]) => `<tr><td>${label}</td><td>${keysFor(spec).map((k) => `<kbd>${k}</kbd>`).join('')}</td></tr>`).join('')}</table>`;
    } else {
      body = `<table>${SETTINGS.map((s) => {
        const v = this.values[s.id];
        let ctl = '';
        if (s.type === 'range') ctl = `<input type="range" data-set="${s.id}" min="${s.min}" max="${s.max}" step="${s.step}" value="${v}"><span class="val">${s.fmt ? s.fmt(v) : (+v).toFixed(2)}</span>`;
        else if (s.type === 'toggle') ctl = `<span class="seg"><button data-set="${s.id}" data-v="true" class="${v ? 'on' : ''}">On</button><button data-set="${s.id}" data-v="false" class="${v ? '' : 'on'}">Off</button></span>`;
        else ctl = `<span class="seg">${s.options.map(([o, l]) => `<button data-set="${s.id}" data-v="${o}" class="${v === o ? 'on' : ''}">${l}</button>`).join('')}</span>`;
        return `<tr><td>${s.label}</td><td>${ctl}</td></tr>`;
      }).join('')}</table>`;
    }
    this.el.innerHTML = `<div class="panel"><h1>${this.title}</h1><div class="tabs">${tab('controls', 'Controls')}${tab('settings', 'Settings')}</div>${body}
      <div class="actions"><button data-act="resume">${this.resumeLabel}</button>${this.fromTitle || !this.leave ? '' : `
      <button class="alt" data-act="restart">${this.sure === 'restart' ? 'Sure? Start over' : 'Restart'}</button><button class="alt" data-act="ship">${this.sure === 'ship' ? 'Sure? Leave the island' : 'Return to the ship'}</button>`}</div>
      ${this.sure ? '<p class="warn">What you have done on this island will be lost.</p>' : ''}</div>`;
  }
  set(id, v) {
    this.values[id] = v; save(this.values); apply(this.game, this.values);
  }
  click(e) {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.tab) { this.tab = t.dataset.tab; this.render(); }
    else if (t.dataset.act === 'resume') { this.close(); if (!this.fromTitle) this.input.dom.requestPointerLock?.(); }
    else if (t.dataset.act === 'restart' || t.dataset.act === 'ship') {
      const a = t.dataset.act;
      if (this.sure === a || this.game.services.hunt?.phase === 'won') this.leave[a](); else { this.sure = a; this.render(); }
    }
    else if (t.dataset.set && t.dataset.v != null) {
      const s = SETTINGS.find((x) => x.id === t.dataset.set);
      this.set(s.id, s.type === 'toggle' ? t.dataset.v === 'true' : t.dataset.v); this.render();
    }
  }
  change(e) {
    const t = e.target;
    if (!t.dataset.set) return;
    const s = SETTINGS.find((x) => x.id === t.dataset.set), v = +t.value;
    this.set(s.id, v);
    const out = t.nextElementSibling; if (out) out.textContent = s.fmt ? s.fmt(v) : v.toFixed(2);
  }
  update(game) {
    // settings that act on the local player wait until it exists
    if (!this.applied && game.world.first('localPlayer', 'mover')) { apply(game, this.values); this.applied = true; }
  }
}
