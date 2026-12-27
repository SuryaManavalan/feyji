// Combat and hunt HUD (ui phase; reads state, changes nothing). Builds its own DOM and styles:
//   - the player's health bar (bottom centre): a light chip trails the bar down when hurt; a red vignette pulses
//   - health bars over hurt enemies (hidden while whole, fade after death)
//   - a hitmarker on the crosshair when the player's blow or shot lands (red and bigger for a kill)
//   - damage numbers rising off whoever the player hit
//   - the hunt: the objective (top centre, counts down) and banners (arrived, killed, cleared)
// Events: health.change, death, revive, hunt.start / progress / won / lost / respawn.
import * as THREE from 'three';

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
@keyframes hm { 0% { opacity: 1; transform: scale(1.35); } 100% { opacity: 0; transform: scale(1); } }
@keyframes hmk { 0% { opacity: 1; transform: scale(1.7); } 60% { opacity: 1; } 100% { opacity: 0; transform: scale(1.1); } }
.dmg { position: fixed; pointer-events: none; font: 700 17px/1 Georgia, serif; color: #fff3d6; text-shadow: 0 1px 0 #000, 0 0 4px #000;
  transform: translate(-50%, -50%); white-space: nowrap; }
.dmg.kill { color: #ff6a4a; font-size: 21px; }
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
    this.bars = new Map(); this.nums = []; this.hurt = 0; this.bannerFor = 0; this.bannerTick = null;
    const local = () => game.world.first('localPlayer')?.[0];
    game.events.on('health.change', (e) => {
      if (e.amount <= 0) return;
      const me = local();
      if (e.id === me) { this.hurt = Math.min(1, this.hurt + 0.25 + e.amount / 40); return; }
      if (e.source !== me) return;
      const dead = e.hp <= 0;
      this.mark(dead);
      const b = game.world.get(e.id, 'body');
      if (b) this.nums.push({ el: el('div', { className: dead ? 'dmg kill' : 'dmg', textContent: Math.round(e.amount) }),
        p: b.position.clone().setY(b.position.y + (b.height ?? 1.8) + 0.1).add(_v.set(Math.random() - 0.5, 0, Math.random() - 0.5).multiplyScalar(0.5)), t: 0 });
    });
    game.events.on('hunt.start', ({ total }) => this.show('Arrived on the island', `${total} islanders live here. Hunt them down.`, 4.5));
    game.events.on('hunt.progress', ({ killed, total }) => {
      this.objective.classList.remove('pop'); void this.objective.offsetWidth; this.objective.classList.add('pop');
      if (killed < total) this.show(`${total - killed} left`, '', 1.6);
    });
    game.events.on('hunt.won', () => this.show('The island is quiet', 'Every islander is dead.', 8));
    game.events.on('hunt.lost', () => { this.show('You were killed', '', 99, true); this.bannerTick = game.services.hunt; });
    game.events.on('hunt.respawn', () => {
      this.show('Back on the beach', '', 2);
      const cam = game.services.camera, m = game.world.get(local(), 'mover');
      if (cam && m) { cam.yaw = m.facing * 180 / Math.PI; cam.pitch = -10; }
    });
  }
  mark(kill) {
    const m = this.marker;
    m.className = ''; void m.offsetWidth; m.className = kill ? 'kill' : 'hit';
  }
  show(title, sub = '', sec = 3, bad = false) {
    this.banner.innerHTML = `${title}${sub ? `<small>${sub}</small>` : ''}`;
    this.banner.className = bad ? 'show bad' : 'show';
    this.bannerFor = sec; this.bannerTick = null;
  }

  update(game, dt) {
    const W = game.world, cam = game.service('camera').camera, canvas = game.service('renderer').canvas.getBoundingClientRect();
    const local = W.first('localPlayer', 'health');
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
    for (const [id, H, body] of W.query('health', 'body')) {
      if (W.has(id, 'localPlayer')) continue;
      const after = H.dead ? game.time - H.diedAt : 0, show = H.hp < H.max && after < 0.8 && body.position.distanceTo(cam.position) < 40;
      if (!show) continue;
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
    // damage numbers: rise and fade
    this.nums = this.nums.filter((n) => {
      n.t += dt;
      if (n.t > 0.9) { n.el.remove(); return false; }
      const s = screen(_v.copy(n.p).setY(n.p.y + n.t * 0.9));
      n.el.style.display = s ? 'block' : 'none';
      if (s) { n.el.style.left = `${s[0]}px`; n.el.style.top = `${s[1]}px`; n.el.style.opacity = (1 - Math.max(0, n.t - 0.5) / 0.4).toFixed(2); }
      return true;
    });
    // the hunt
    const S = game.services.hunt;
    if (S) {
      const text = S.phase === 'won' ? 'Island cleared' : `${S.spec.title ?? 'Hunt'} · <b>${S.total - S.killed}</b> left`;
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
