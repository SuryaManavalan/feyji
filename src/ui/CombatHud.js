// Combat and hunt HUD (ui phase; reads state, changes nothing). Builds its own DOM and styles:
//   - the player's health bar (bottom centre): a light chip trails the bar down when hurt; a red vignette pulses
//   - health bars over hurt enemies you can see: hit in the last BAR.recent s, within BAR.range m, and in sight from
//     the camera (solid things block, leaves dim: ai/perception clarity), checked a few times a second
//   - a hitmarker on the crosshair when the player's blow or shot lands (red and bigger for a kill)
//   - damage numbers rising off whoever the player hit (off with the 'numbers' setting)
//   - headshots: a gold hitmarker, a big bouncing HEADSHOT pop (xN for a streak: headshots within HEAD.streak s
//     of each other), gold numbers; sounds (audio/sfx.js, the 'sfx' service) climb with the streak
//   - ammo (pebbles): a counter under the crosshair while a ranged item is out (also the quick-drawn slingshot on
//     aim), red when empty; a find ('ammo.found') bumps it and pops "+1 pebble"
//   - the hunt: the objective (top centre: islanders left, then the build) and banners
// Events: health.change, death, revive, hunt.start / progress / build / won / lost / respawn.
import * as THREE from 'three';
import { clarity } from '../gameplay/ai/perception.js';

const BAR = { range: 25, recent: 10, seen: 0.3, every: 0.2 };
const HEAD = { streak: 4 };
// damage numbers: screen-space arc (px/s, px/s^2), pop-in scale, life (s)
const NUM = { side: [55, 110], up: 260, gravity: 520, pop: 1.8, popTime: 0.12, life: 0.85, fade: 0.25 };

const CSS = `
#hp { position: fixed; left: 50%; bottom: 30px; transform: translateX(-50%); width: 300px; height: 14px; pointer-events: none;
  background: #1c1410cc; border: 2px solid #2a1d14; box-shadow: 0 0 0 1px #c9a46a88, 0 2px 6px #0008; }
#hp i { position: absolute; left: 0; top: 0; bottom: 0; display: block; }
#hp .chip { background: #f3e1b4; transition: width .45s ease-in .25s; }
#hp .fill { background: linear-gradient(#e0533b, #9e2418); }
#hp span { position: absolute; right: 4px; top: -1px; font: 600 11px/14px Georgia, serif; color: #f6e8c8; text-shadow: 0 1px 2px #000; }
#hp.low .fill { animation: hplow 0.8s infinite alternate; }
@keyframes hplow { to { filter: brightness(1.6); } }
#vignette { position: fixed; inset: 0; pointer-events: none; opacity: 0;
  background: radial-gradient(ellipse at center, transparent 55%, #8a0d06 120%); }
#hitmarker { position: fixed; left: 50%; top: 50%; width: 34px; height: 34px; margin: -17px 0 0 -17px; pointer-events: none; opacity: 0; }
#hitmarker i { position: absolute; left: 16px; top: 0; width: 2px; height: 9px; background: #fff; box-shadow: 0 0 2px #000; transform-origin: 1px 17px; }
#hitmarker i:nth-child(1) { transform: rotate(45deg); } #hitmarker i:nth-child(2) { transform: rotate(135deg); }
#hitmarker i:nth-child(3) { transform: rotate(225deg); } #hitmarker i:nth-child(4) { transform: rotate(315deg); }
#hitmarker.hit { animation: hm .22s ease-out; }
#hitmarker.kill { animation: hmk .5s ease-out; } #hitmarker.kill i { background: #ff4a32; height: 11px; }
#hitmarker.head { animation: hmh .45s cubic-bezier(.2,1.6,.4,1); } #hitmarker.head i { background: #ffd23a; height: 12px; box-shadow: 0 0 6px #ffb000, 0 0 2px #000; }
@keyframes hmh { 0% { opacity: 1; transform: scale(2.2) rotate(-45deg); } 50% { opacity: 1; transform: scale(1.15) rotate(0); } 100% { opacity: 0; transform: scale(1); } }
#headpop { position: fixed; left: 50%; top: 38%; pointer-events: none; text-align: center; opacity: 0; transform: translate(-50%, -50%);
  font: 900 34px/1 Impact, 'Arial Black', sans-serif; letter-spacing: .04em; color: #ffe14a;
  -webkit-text-stroke: 2px #6b2a00; text-shadow: 0 3px 0 #b34700, 0 0 18px #ffae00aa; white-space: nowrap; }
#headpop small { display: block; font-size: .62em; color: #fff; -webkit-text-stroke: 1.5px #6b2a00; margin-top: 2px; }
#headpop.go { animation: headpop 1.05s cubic-bezier(.2,1.5,.35,1) forwards; }
@keyframes headpop { 0% { opacity: 0; transform: translate(-50%, -50%) scale(.2) rotate(-12deg); }
  18% { opacity: 1; transform: translate(-50%, -50%) scale(1.35) rotate(5deg); } 34% { transform: translate(-50%, -50%) scale(.95) rotate(-2deg); }
  50% { transform: translate(-50%, -50%) scale(1.05) rotate(0); } 80% { opacity: 1; } 100% { opacity: 0; transform: translate(-50%, -110%) scale(1); } }
#headflash { position: fixed; inset: 0; pointer-events: none; opacity: 0; background: radial-gradient(ellipse at center, transparent 50%, #ffc21a66 130%); }
#headflash.go { animation: hflash .35s ease-out; } @keyframes hflash { 0% { opacity: 1; } 100% { opacity: 0; } }
@keyframes hm { 0% { opacity: 1; transform: scale(1.35); } 100% { opacity: 0; transform: scale(1); } }
@keyframes hmk { 0% { opacity: 1; transform: scale(1.7); } 60% { opacity: 1; } 100% { opacity: 0; transform: scale(1.1); } }
.dmg { position: fixed; pointer-events: none; white-space: nowrap; will-change: transform, opacity;
  font: italic 900 26px/1 'Arial Black', Impact, system-ui, sans-serif; letter-spacing: .01em; color: #fff;
  -webkit-text-stroke: 2px #111; paint-order: stroke fill; text-shadow: 0 3px 0 #000a; }
.dmg.head { color: #ffd21f; font-size: 34px; -webkit-text-stroke: 2.5px #2b1600; text-shadow: 0 3px 0 #000a, 0 0 12px #ffae0088; }
.ebar { position: fixed; width: 58px; height: 6px; transform: translate(-50%, -100%); pointer-events: none; background: #160e0bcc;
  border: 1px solid #000; transition: opacity .4s; }
.ebar i { display: block; height: 100%; background: linear-gradient(#e86a3e, #a5261a); }
#objective { position: fixed; left: 50%; top: 16px; transform: translateX(-50%); pointer-events: none; text-align: center;
  font: 600 15px/1.3 Georgia, serif; color: #f6e8c8; text-shadow: 0 1px 3px #000; letter-spacing: .04em; }
#objective b { color: #ffd38a; } #objective.pop b { animation: pop .5s ease-out; }
@keyframes pop { 0% { color: #fff; font-size: 1.4em; } 100% { } }
#banner { position: fixed; left: 50%; top: 30%; transform: translateX(-50%); pointer-events: none; text-align: center; opacity: 0;
  font: 600 30px/1.3 Georgia, serif; color: #f6e8c8; text-shadow: 0 2px 6px #000; transition: opacity .6s; }
#banner small { display: block; font-size: 15px; color: #e8cfa0; margin-top: 6px; }
#banner.show { opacity: 1; } #banner.bad { color: #ff8a6a; }
#ammo { display: none !important; }
#pebbles { position: fixed; left: calc(50% + 34px); top: calc(50% + 26px); pointer-events: none; display: none; align-items: center; gap: 6px;
  font: italic 900 20px/1 'Arial Black', Impact, system-ui, sans-serif; color: #fff; -webkit-text-stroke: 1.5px #111; paint-order: stroke fill; }
#pebbles.show { display: flex; }
#pebbles i { width: 14px; height: 11px; border-radius: 50% 45% 50% 40%; background: radial-gradient(circle at 35% 30%, #d9d2c2, #8a8273 60%, #5b554b);
  box-shadow: 0 0 0 1.5px #111; }
#pebbles.empty { color: #ff5a3c; } #pebbles.empty i { filter: grayscale(1) brightness(.6); }
#pebbles.bump { animation: pbump .35s cubic-bezier(.2,1.8,.4,1); } @keyframes pbump { 0% { transform: scale(1.6); } 100% { transform: scale(1); } }
.found { position: fixed; left: 50%; top: calc(50% + 60px); pointer-events: none; white-space: nowrap; transform: translate(-50%, 0);
  font: italic 900 22px/1 'Arial Black', Impact, system-ui, sans-serif; color: #c8f56a; -webkit-text-stroke: 1.5px #1a2a00; paint-order: stroke fill;
  animation: found 1.1s cubic-bezier(.2,1.5,.4,1) forwards; }
@keyframes found { 0% { opacity: 0; transform: translate(-50%, 10px) scale(.4); } 20% { opacity: 1; transform: translate(-50%, 0) scale(1.25); }
  35% { transform: translate(-50%, 0) scale(1); } 75% { opacity: 1; } 100% { opacity: 0; transform: translate(-50%, -34px) scale(1); } }
`;

const el = (tag, attrs = {}, parent = document.body) => Object.assign(parent.appendChild(document.createElement(tag)), attrs);
const _v = new THREE.Vector3();

export class CombatHud {
  phase = 'ui';
  init(game) {
    el('style', { textContent: CSS }, document.head);
    this.hp = el('div', { id: 'hp', innerHTML: '<i class="chip"></i><i class="fill"></i><span></span>' });
    this.vignette = el('div', { id: 'vignette' });
    this.marker = el('div', { id: 'hitmarker', innerHTML: '<i></i><i></i><i></i><i></i>' });
    this.objective = el('div', { id: 'objective' });
    this.banner = el('div', { id: 'banner' });
    this.pebbles = el('div', { id: 'pebbles' }); this.pebbles.innerHTML = '<i></i><b>0</b>';
    game.events.on('ammo.found', ({ id, ammo, count }) => {
      if (id !== game.world.first('localPlayer')?.[0]) return;
      const t = el('div', { className: 'found', textContent: `+${count} ${ammo}` }); setTimeout(() => t.remove(), 1200);
      const p = this.pebbles; p.classList.remove('bump'); void p.offsetWidth; p.classList.add('bump');
    });
    this.headpop = el('div', { id: 'headpop' }); this.headflash = el('div', { id: 'headflash' });
    this.streak = 0; this.headAt = -1e9;
    this.bars = new Map(); this.nums = []; this.hurt = 0; this.bannerFor = 0; this.bannerTick = null;
    const local = () => game.world.first('localPlayer')?.[0];
    game.events.on('health.change', (e) => {
      if (e.amount <= 0) return;
      const me = local();
      const sfx = game.services.sfx;
      if (e.id === me) { this.hurt = Math.min(1, this.hurt + 0.25 + e.amount / 40); sfx?.hurt(); return; }
      if (e.source !== me) return;
      const dead = e.hp <= 0, head = e.zone === 'head';
      if (head) {
        this.streak = game.time - this.headAt < HEAD.streak ? this.streak + 1 : 1; this.headAt = game.time;
        this.pop(dead ? 'HEADSHOT KILL!' : 'HEADSHOT!', this.streak > 1 ? `x${this.streak}` : '');
        sfx?.headshot(this.streak);
      } else sfx?.hit();
      if (dead) sfx?.kill(head);
      this.mark(head ? 'head' : dead ? 'kill' : 'hit');
      const b = game.world.get(e.id, 'body');
      if (b && game.settings?.numbers !== false) {
        // Fortnite-style: pops in at the hit, arcs up and to one side (alternating), same size at any distance
        const side = (this.side = -(this.side ?? 1)), N = NUM;
        this.nums.push({ el: el('div', { className: head ? 'dmg head' : 'dmg', textContent: Math.round(e.amount) }),
          p: b.position.clone().setY(b.position.y + (b.height ?? 1.8) * (head ? 0.95 : 0.7)), t: 0,
          vx: side * (N.side[0] + Math.random() * (N.side[1] - N.side[0])), vy: -N.up * (0.85 + Math.random() * 0.3) });
      }
    });
    game.events.on('hunt.start', ({ total }) => this.show('Arrived on the island', `${total} islanders live here. Hunt them down.`, 4.5));
    game.events.on('hunt.progress', ({ killed, total }) => {
      this.objective.classList.remove('pop'); void this.objective.offsetWidth; this.objective.classList.add('pop');
      if (killed < total) this.show(`${total - killed} left`, '', 1.6);
    });
    game.events.on('hunt.build', () => this.show('Every islander is dead', game.services.hunt?.spec.build?.objective ?? '', 6));
    game.events.on('hunt.won', () => this.show(game.services.hunt?.spec.build ? 'The shrine is complete' : 'Every islander is dead', '', 3));
    game.events.on('hunt.lost', () => { this.show('You were killed', '', 99, true); this.bannerTick = game.services.hunt; });
    game.events.on('hunt.respawn', () => {
      this.show('Back on the beach', '', 2);
      const cam = game.services.camera, m = game.world.get(local(), 'mover');
      if (cam && m) { cam.yaw = m.facing * 180 / Math.PI; cam.pitch = -10; }
    });
  }
  mark(kind) {
    const m = this.marker;
    m.className = ''; void m.offsetWidth; m.className = kind;
  }
  pop(text, sub) {
    const p = this.headpop, f = this.headflash;
    p.innerHTML = `${text}${sub ? `<small>${sub}</small>` : ''}`;
    p.style.fontSize = `${34 + Math.min(this.streak - 1, 5) * 5}px`;
    p.className = ''; f.className = ''; void p.offsetWidth; p.className = 'go'; f.className = 'go';
  }
  show(title, sub = '', sec = 3, bad = false) {
    this.banner.innerHTML = `${title}${sub ? `<small>${sub}</small>` : ''}`;
    this.banner.className = bad ? 'show bad' : 'show';
    this.bannerFor = sec; this.bannerTick = null;
  }

  update(game, dt) {
    const W = game.world, cam = game.service('camera').camera, canvas = game.service('renderer').canvas.getBoundingClientRect();
    const local = W.first('localPlayer', 'health');
    // ammo, while a ranged item is out
    const me = local?.[0], eq = me != null ? W.get(me, 'equipment') : null, items = game.registry('item');
    const R = eq?.held && items.has(eq.held) ? items.get(eq.held).ranged : null, n = R ? eq.ammo?.[R.ammo] ?? 0 : 0;
    this.pebbles.classList.toggle('show', !!R);
    if (R) { this.pebbles.classList.toggle('empty', n <= 0); if (n !== this.ammoN) this.pebbles.lastChild.textContent = this.ammoN = n; }
    // the player's bar
    if (local) {
      const [, , H] = local, k = Math.max(0, H.hp / H.max) * 100;
      this.hp.children[1].style.width = `${k}%`; this.hp.children[0].style.width = `${k}%`;
      this.hp.children[2].textContent = `${Math.ceil(H.hp)} / ${H.max}`;
      this.hp.classList.toggle('low', k < 30 && !H.dead);
      this.vignette.style.opacity = Math.min(1, this.hurt + (H.dead ? 0.85 : k < 30 ? 0.35 : 0)).toFixed(3);
    }
    this.hurt = Math.max(0, this.hurt - dt * 1.6);
    // screen position of a world point (null behind the camera)
    const screen = (p) => { _v.copy(p).project(cam); return _v.z > 1 ? null : [canvas.left + (_v.x + 1) / 2 * canvas.width, canvas.top + (1 - _v.y) / 2 * canvas.height]; };
    // enemy bars: hurt and alive, or a moment after death
    const live = new Set();
    this.sightT = (this.sightT ?? 0) - dt;
    const look = this.sightT <= 0;
    if (look) this.sightT = BAR.every;
    for (const [id, H, body] of W.query('health', 'body')) {
      if (W.has(id, 'localPlayer')) continue;
      const after = H.dead ? game.time - H.diedAt : 0;
      if (!(H.hp < H.max && after < 0.8 && game.time - (H.hitAt ?? -1e9) < BAR.recent && body.position.distanceTo(cam.position) < BAR.range)) continue;
      // in sight from the camera (its head or chest), refreshed a few times a second
      if (look) {
        const top = body.position.clone().setY(body.position.y + (body.height ?? 1.8) * 0.9), mid = body.position.clone().setY(body.position.y + (body.height ?? 1.8) * 0.55);
        (this.inSight ??= new Map()).set(id, Math.max(clarity(game, cam.position, top), clarity(game, cam.position, mid)) >= BAR.seen);
      }
      if (!H.dead && !this.inSight?.get(id)) continue;
      live.add(id);
      let b = this.bars.get(id);
      if (!b) { b = el('div', { className: 'ebar', innerHTML: '<i></i>' }); this.bars.set(id, b); }
      const s = screen(_v.copy(body.position).setY(body.position.y + (body.height ?? 1.8) + 0.35));
      b.style.display = s ? 'block' : 'none';
      if (s) { b.style.left = `${s[0]}px`; b.style.top = `${s[1]}px`; }
      b.firstChild.style.width = `${Math.max(0, H.hp / H.max) * 100}%`;
      b.style.opacity = H.dead ? 0 : 1;
    }
    for (const [id, b] of this.bars) if (!live.has(id)) { b.remove(); this.bars.delete(id); }
    // damage numbers: pop, arc, fade
    this.nums = this.nums.filter((n) => {
      n.t += dt;
      const N = NUM, t = n.t;
      if (t > N.life) { n.el.remove(); return false; }
      const s = screen(_v.copy(n.p));
      n.el.style.display = s ? 'block' : 'none';
      if (s) {
        const x = s[0] + n.vx * t, y = s[1] + n.vy * t + 0.5 * N.gravity * t * t;
        const k = t < N.popTime ? N.pop + (1 - N.pop) * (t / N.popTime) ** 0.6 : 1;
        n.el.style.left = `${x}px`; n.el.style.top = `${y}px`;
        n.el.style.transform = `translate(-50%, -50%) scale(${k.toFixed(3)})`;
        n.el.style.opacity = Math.min(1, (N.life - t) / N.fade).toFixed(2);
      }
      return true;
    });
    // the hunt
    const S = game.services.hunt;
    if (S) {
      const phase = S.phase === 'dead' ? S.resume : S.phase;
      const text = phase === 'won' ? (S.spec.end?.title ?? 'Island cleared') : phase === 'build' ? (S.spec.build.objective ?? 'Build')
        : `${S.spec.title ?? 'Hunt'} · <b>${S.total - S.killed}</b> left`;
      if (text !== this.objText) this.objective.innerHTML = this.objText = text;
      if (this.bannerTick && S.phase === 'dead') {
        const left = Math.max(0, Math.ceil((S.spec.respawn ?? 4) - (game.time - S.deadAt)));
        const sub = `<small>Back to the beach in ${left}…</small>`;
        if (sub !== this.subText) { this.banner.innerHTML = `You were killed${this.subText = sub}`; }
      }
    }
    this.bannerFor -= dt;
    if (this.bannerFor <= 0) this.banner.classList.remove('show');
  }
}
