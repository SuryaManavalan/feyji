// The title: the ship at sea (render/SeaScene.js) with the menu over it, then the sea chart, then the voyage to the island chosen.
// It runs before the game loop starts and has its own frame loop, so nothing of the game needs to know about it.
//   new TitleScreen(game, {curtain, menu (OptionsMenu), preload()});  await run({open: 'press' | 'menu' | 'chart'}) -> {id, hunt}, the screen black
// Steps: press (any key: browsers hold the sound back until then) -> menu -> chart -> voyage. Mouse or keys: arrows / WASD, Enter, Esc.
// Data: content/voyage.js. The 'title' service while it is up.
import { TITLE, CHART, ISLANDS, MENU, SAIL } from '../../content/voyage.js';
import { load as progress } from '../../platform/progress.js';
import { SeaScene } from '../../render/SeaScene.js';
import { chart, states } from './chart.js';

const CSS = `
body.title > *:not(canvas):not(#title):not(#menu):not(#curtain) { visibility: hidden !important; }
#title { position: fixed; inset: 0; z-index: 8; font-family: Georgia, serif; color: #fff3da; user-select: none; }
#title .shade { position: absolute; inset: 0; background: linear-gradient(90deg, #120b08c0, #120b0866 32%, transparent 58%); opacity: 0; transition: opacity .8s; }
#title[data-step=menu] .shade { opacity: 1; } #title[data-step=press] .shade { opacity: .6; } #title[data-step=chart] .shade { opacity: 1; background: #120b0899; }
#title .step { position: absolute; inset: 0; opacity: 0; visibility: hidden; transition: opacity .5s, visibility .5s; }
#title[data-step=press] .press, #title[data-step=menu] .main, #title[data-step=chart] .chart, #title[data-step=voyage] .voyage { opacity: 1; visibility: visible; }
#title h1 { margin: 0; font-weight: 400; color: #ffe2a8; text-shadow: 0 2px 2px #3a1c0c, 0 6px 26px #000a; letter-spacing: .06em; line-height: 1; }
#title .press { display: flex; flex-direction: column; justify-content: center; padding-left: max(6vw, 28px); cursor: pointer; }
#title .press h1 { font-size: min(22vh, 15vw); margin-bottom: 5vh; }
#title .press p { margin: 0; font-size: 20px; text-shadow: 0 1px 4px #000; animation: titlepulse 2.4s ease-in-out infinite; } @keyframes titlepulse { 50% { opacity: .35; } }
#title .main { display: flex; flex-direction: column; justify-content: center; align-items: flex-start; padding-left: max(6vw, 28px); }
#title .main h1 { font-size: min(13vh, 13vw); margin-bottom: 5vh; }
#title .item { display: flex; align-items: baseline; gap: 14px; margin-left: -14px; background: none; border: 0; padding: 7px 0; font: 400 27px Georgia, serif; color: #f1ddb8; cursor: pointer;
  text-shadow: 0 1px 4px #000; transition: transform .15s, color .15s; }
#title .item small { font-size: 14px; color: #cdb58c; }
#title .item::before { content: ''; align-self: center; width: 0; height: 2px; background: #ffd38a; transition: width .15s; }
#title .item.on { color: #ffd38a; } #title .item.on::before { width: 26px; } #title .item.off { color: #b9a68a; cursor: default; }
#title .chart { display: flex; align-items: center; justify-content: center; }
#title .sheet { display: grid; grid-template-columns: minmax(0, 1fr) 270px; width: min(1160px, 94vw); max-height: 90vh; color: #3b2313; background: #dfc493; box-shadow: 0 18px 60px #000b, inset 0 0 70px #8a5a2a88; border: 1px solid #7a5128; }
#title svg { display: block; width: 100%; height: 100%; max-height: 88vh; border-right: 1px solid #9c7440; }
#title svg text { font: 24px Georgia, serif; text-anchor: middle; fill: #4a2c17; }
#title .waves { fill: none; stroke: #a97f4b; stroke-width: 1.4; opacity: .5; } #title .shoal { fill: none; stroke: #a97f4b; stroke-width: 1.2; stroke-dasharray: 3 5; }
#title .land { fill: #cda76a; stroke: #5b3719; stroke-width: 2.4; } #title .trees { fill: none; stroke: #5b3719; stroke-width: 1.8; }
#title .isle { cursor: pointer; } #title .isle.later { opacity: .5; } #title .isle.open .land { fill: #c98a5a; } #title .isle.cleared .land { fill: #a9b06c; }
#title .isle:hover .land { stroke-width: 3.4; } #title .isle.chosen .land { stroke: #a3231a; stroke-width: 4; } #title .isle.chosen text { fill: #8c1d14; font-weight: 700; }
#title .shrine { fill: #f4e6c4; stroke: #3b2313; stroke-width: 2; stroke-linejoin: round; }
#title .route { fill: none; stroke: #a3231a; stroke-width: 3.2; stroke-dasharray: 9 8; animation: route 1.2s linear infinite; } @keyframes route { to { stroke-dashoffset: -17; } }
#title .ship path { fill: #5b3719; stroke: #3b2313; stroke-width: 2.4; stroke-linejoin: round; } #title .ship .sail { fill: #f4e6c4; } #title .rose path { fill: #a3231a; opacity: .75; }
#title .info { display: flex; flex-direction: column; padding: 26px 22px 20px; } #title .info h2 { margin: 0 0 4px; font-size: 25px; font-weight: 600; }
#title .info .state { font-size: 14px; color: #8c1d14; margin-bottom: 14px; } #title .info .state.cleared { color: #56601f; }
#title .info p { margin: 0 0 14px; font-size: 16px; line-height: 1.5; } #title .info dl { display: grid; grid-template-columns: auto auto; justify-content: start; gap: 3px 14px; margin: 0; font-size: 15px; } #title .info dd { margin: 0; font-weight: 600; }
#title .info .go { margin-top: auto; padding: 12px; font: 600 18px Georgia, serif; color: #fff3da; background: #8c1d14; border: 0; cursor: pointer; } #title .info .go:hover { background: #a92a1e; }
#title .info .go:disabled { background: #a98f66; cursor: default; } #title .info .back { margin-top: 8px; padding: 8px; font: 15px Georgia, serif; color: #4a2c17; background: none; border: 1px solid #9c7440; cursor: pointer; }
#title button:focus-visible { outline: 2px solid #ffd38a; outline-offset: 3px; }
#title .voyage p { position: absolute; left: 0; right: 0; bottom: 9vh; margin: 0; text-align: center; font-size: 26px; text-shadow: 0 1px 5px #000; }
@media (max-width: 760px), (max-height: 420px) { #title .sheet { grid-template-columns: minmax(0, 1fr) 210px; } #title .item { font-size: 21px; padding: 4px 0; } #title .info { padding: 14px; } #title .info h2 { font-size: 19px; } #title .info p { font-size: 14px; } }
`;
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const NEXT = ['ArrowDown', 'KeyS', 'ArrowRight', 'KeyD'], PREV = ['ArrowUp', 'KeyW', 'ArrowLeft', 'KeyA'], YES = ['Enter', 'NumpadEnter', 'Space'];

export class TitleScreen {
  constructor(game, { curtain, menu, preload = null }) { Object.assign(this, { game, curtain, menu, preload, at: 0 }); }
  async run({ open = 'press' } = {}) {
    const { game } = this, done = new Promise((r) => { this.done = r; });
    this.style = document.head.appendChild(Object.assign(document.createElement('style'), { textContent: CSS }));
    this.el = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'title', innerHTML: `<div class="shade"></div>
      <div class="step press"><h1>${TITLE}</h1><p>Press any key</p></div><div class="step main"><h1>${TITLE}</h1>
      ${MENU.map((m, i) => `<button class="item ${m.off ? 'off' : ''}" data-item="${i}">${m.label}${m.off ? `<small>${m.off}</small>` : ''}</button>`).join('')}</div>
      <div class="step chart"><div class="sheet"></div></div><div class="step voyage"><p></p></div>` }));
    document.body.classList.add('title'); game.provide('title', this);
    this.progress = progress(); this.isles = states(ISLANDS, this.progress);
    this.chosen = (this.isles.find((i) => i.state === 'open') ?? this.isles.findLast((i) => i.state === 'cleared') ?? this.isles[0]).id;
    this.keys = (e) => this.key(e); addEventListener('keydown', this.keys);
    this.el.addEventListener('click', (e) => this.click(e));
    this.el.addEventListener('pointermove', (e) => { const i = e.target.closest?.('.item:not(.off)'); if (i && this.at !== +i.dataset.item) { this.at = +i.dataset.item; this.mark(); } });
    this.mark();
    try { this.sea = await new SeaScene(game.service('renderer')).load(); } catch (e) { console.error('title: the sea:', e); }     // the menu works without it
    this.step(open, { cut: true });
    this.frame(performance.now()); this.curtain.up();
    this.ready = this.sea?.people();
    Promise.resolve(this.ready).then(() => this.preload?.()).catch(() => {});         // what the island needs, while the menu is read
    return done;
  }
  step(name, o) {
    this.at0 = performance.now(); this.is = name; this.el.dataset.step = name; this.sea?.shot(name, o);
    if (name === 'chart') this.draw();
  }
  frame(now) {
    if (!this.el) return;
    this.raf = requestAnimationFrame((t) => this.frame(t));
    const dt = Math.min(0.1, Math.max(0, (now - (this.last ?? now)) / 1000)), sfx = this.game.services.sfx; this.last = now;
    if (!this.covered) this.sea?.update(dt);
    if (this.is === 'voyage' && this.sea) this.sea.near = Math.min(1, (now - this.at0) / 1000 / SAIL.voyage);
    if (sfx?.ctx?.state === 'running') { sfx.music?.update(dt, { place: 'calm' }); sfx.bed('waves', this.covered ? 0.4 : 0.9); }
  }
  mark() { this.el.querySelectorAll('.item').forEach((b, i) => b.classList.toggle('on', i === this.at)); }
  tick() { this.game.services.sfx?.tap?.(); }
  key(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || this.menu.shown || this.curtain.on) return;
    if (this.is === 'press') { if (e.key !== 'Escape') { e.preventDefault(); this.tick(); this.step('menu'); } return; }
    if (e.repeat && YES.includes(e.code)) return;
    const d = NEXT.includes(e.code) ? 1 : PREV.includes(e.code) ? -1 : 0, yes = YES.includes(e.code);
    if (d || yes) e.preventDefault();
    if (this.is === 'menu') {
      if (d) { do this.at = (this.at + d + MENU.length) % MENU.length; while (MENU[this.at].off); this.mark(); }
      if (yes) this.pick(MENU[this.at]);
    } else if (this.is === 'chart') {
      if (d) { const L = this.isles, i = L.findIndex((x) => x.id === this.chosen); this.chosen = L[(i + d + L.length) % L.length].id; this.draw(); }
      if (yes) this.sail();
      if (e.key === 'Escape') this.step('menu');
    }
  }
  click(e) {
    if (this.is === 'press') { this.tick(); this.step('menu'); return; }
    const t = e.target, item = t.closest('.item'), isle = t.closest('.isle');
    if (this.is === 'menu' && item) this.pick(MENU[+item.dataset.item]);
    else if (this.is === 'chart') {
      if (isle) { this.chosen = isle.dataset.isle; this.tick(); this.draw(); }
      else if (t.closest('.go')) this.sail();
      else if (t.closest('.back')) this.step('menu');
    }
  }
  pick(m) {
    if (m.off) return;
    this.tick();
    if (m.id === 'play') this.step('chart'); else this.menu.open(m.label, 'Back', { tab: m.id });
  }
  where() {
    const last = ISLANDS.find((i) => i.id === this.progress.last);
    return last ? [last.at[0] - last.size * 1.35, last.at[1] + last.size * 0.75] : CHART.ship;
  }
  draw() {
    const I = this.isles.find((i) => i.id === this.chosen), P = this.progress.islands[I.id];
    this.el.querySelector('.sheet').innerHTML = `${chart(this.isles, { chosen: this.chosen, ship: this.where(), size: CHART })}<div class="info"><h2>${I.name}</h2>
      <div class="state ${I.state}">${{ cleared: 'Cleared: the spirit is trapped', open: 'Cannibals live here', later: I.harbour ? 'Safe' : 'Closed' }[I.state]}</div>
      <p>${I.state === 'later' ? I.later ?? 'Clear the island before it first.' : I.state === 'cleared' ? I.done ?? I.about : I.about}</p>
      ${P?.cleared ? `<dl><dt>Best time</dt><dd>${clock(P.best)}</dd><dt>Times cleared</dt><dd>${P.times}</dd></dl>` : ''}
      <button class="go" ${I.state === 'later' ? 'disabled' : ''}>${I.state === 'cleared' ? 'Sail there again' : 'Set sail'}</button><button class="back">Back</button></div>`;
  }
  async sail() {
    const I = this.isles.find((i) => i.id === this.chosen);
    if (!I || I.state === 'later' || this.is !== 'chart') return;
    this.tick();
    this.game.service('input').dom.requestPointerLock?.()?.catch?.(() => {});      // now, while the click counts
    this.el.querySelector('.voyage p').textContent = `Sailing to ${I.name.toLowerCase()}`;
    this.step('voyage', { time: 0.9 });
    await new Promise((r) => setTimeout(r, SAIL.voyage * 1000));
    await this.curtain.down(I.name, I.about);
    this.covered = true;                                                        // the sea stops; the music goes on
    await this.ready;
    this.sea?.leave(); this.sea = null; this.el.style.display = 'none'; removeEventListener('keydown', this.keys);
    this.done(I);
  }
  // the game takes over (its own systems play the music from here)
  close() {
    cancelAnimationFrame(this.raf); this.el?.remove(); this.style?.remove(); this.el = null;
    document.body.classList.remove('title'); delete this.game.services.title;
  }
}
