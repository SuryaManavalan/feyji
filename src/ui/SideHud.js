// The words for side goals (ui): what the one under way asks, its clock, and the way to the next ring; how many of the island's are done. Reads state and events only.
// Also a small pennant that shows where the nearest banner is: at the edge of the screen while it is out of sight, over the banner while it is far; gone close by, in a fight, in talks and scenes.
import * as THREE from 'three';
import { KINDS, spotOf } from '../content/sides.js';
const MARK = { from: 60, near: 13, top: 5.6, edge: 46, under: 104 }, _v = new THREE.Vector3();                    // m: shown within, not within; how high on the pole; px from the screen's edge; px from the top, below the story step
const HINT = { after: 7, show: 7, within: 22 };                                                            // s of quiet after a story step or note; s it stays; m
const SIGN = { race: 'M3 13 L10 8 L9 3 L14 7 L20 5 L15 10 L13 15 L11 11 Z', bells: 'M11 3 Q15 4 15 9 L17 14 H5 L7 9 Q7 4 11 3 M9.5 15 h3 v2 h-3 Z', carry: 'M4 13 h14 v4 h-14 Z M6 8.5 h10 v3.5 h-10 Z M8 4.5 h6 v3 h-6 Z', waves: 'M11 4 a6 6 0 1 0 .1 0 Z M11 7 a3 3 0 1 1 -.1 0 Z', guard: 'M11 2 Q17 8 16 13 Q15 17 11 17 Q6 17 6 12 Q6 9 8 7 Q9 9 10 9 Q11 6 11 2 Z' };
const CSS = `#mark { position: fixed; left: 0; top: 0; pointer-events: none; opacity: 0; transition: opacity .5s; text-align: center; font: 600 12px/1 Georgia, serif; color: #f6e8c8; text-shadow: 0 1px 3px #000; } #mark svg { display: block; margin: 0 auto 3px; filter: drop-shadow(0 1px 2px #000a); } #mark i { position: absolute; left: 50%; top: 14px; width: 0; height: 0; }
#mark i::after { content: ''; position: absolute; left: 21px; top: -5px; border: 5px solid transparent; border-left: 7px solid currentColor; }
#side { position: fixed; left: 22px; top: 18px; width: min(290px, calc(50vw - 250px)); pointer-events: none; font: 600 14px/1.4 Georgia, serif; color: #f6e8c8; text-shadow: 0 1px 3px #000; }
#side b { color: #ffd38a; } #side small { display: block; font-weight: 400; color: #e8cfa0; } #side .clock { font-size: 24px; color: #fff; } #side .clock.low { color: #ff8a6a; }`;
const LINE = {
  race: (A) => `Lap ${Math.floor(A.i / A.spec.points.length) + 1} of ${A.spec.laps ?? 1} · ring ${A.i % A.spec.points.length + 1} of ${A.spec.points.length}`, bells: (A) => `${A.i} of ${A.n} bells`, carry: (A) => `${A.i} of ${A.n} stones in the circle`,
  waves: (A) => `Wave ${Math.min(A.n, A.i + 1)} of ${A.n} · ${A.foes.size} left`, guard: (A) => (A.out > 0 ? '<b>Go back to the circle!</b>' : 'Stay in the circle'),
};
export class SideHud {
  phase = 'ui';
  init(game) {                                                          // a goal that belongs to the story is the current step: ui/StoryHud.js says it
    document.head.append(Object.assign(document.createElement('style'), { textContent: CSS })); this.el = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'side' }));
    this.mark = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'mark', innerHTML: '<i></i><svg width="26" height="30" viewBox="0 0 22 25"><path class="c" d="M1 1 H21 V24 L11 18.5 L1 24 Z" stroke="#1c120c" stroke-width="1.6"/><path class="s" fill="#fff4d8"/></svg><span></span>' }));
    const note = (title, text, kind) => game.events.emit('quest.note', { title, text, kind });
    this.hint = null; this.quiet = HINT.after;                                       // a banner nearby: a small line under the count, once per goal, kept back while the story has just said something
    for (const e of ['quest.step', 'quest.note', 'quest.done']) game.events.on(e, () => { this.quiet = game.time + HINT.after; });
    game.events.on('side.near', ({ spec }) => { if (!spec.story) this.hint = { spec, till: null }; });
    game.events.on('side.start', ({ spec }) => note(spec.title, spec.text));
    game.events.on('side.done', ({ spec, coins, fast }) => note(`${spec.title}: done`, `${spec.won} +${coins} coins${fast ? ' (fast!)' : ''}`));
    game.events.on('side.lost', ({ spec, why }) => note(`${spec.title}: not this time`, `${why}. ${spec.story ? 'Go back to the flag and try again' : 'You can try again at the flag'}`));
    game.events.on('side.all', ({ coins }) => setTimeout(() => note('All side goals on this island are done', `The crew is proud of you. +${coins} coins`), 5200));
  }
  update(game) {
    const S = game.services.sides; let html = '';
    if (S?.list.length && !game.services.cutscene?.active) {
      const A = S.active?.spec.story ? null : S.active, mine = S.list.filter((g) => !g.spec.story), me = game.world.first('localPlayer', 'body')?.[2].position;
      if (A) {
        html = `<b>${A.spec.title}</b><small>${LINE[A.spec.kind](A)}</small>`; if (A.left != null) html += `<span class="clock${A.left < 10 && A.spec.kind !== 'guard' ? ' low' : ''}">${Math.ceil(Math.max(0, A.left))}</span>`;
        const p = A.spec.points?.[A.i % A.spec.points.length]; if (p && me) { const cam = game.services.camera, a = Math.atan2(p[0] - me.x, p[1] - me.z) - (cam?.yaw ?? 0) * Math.PI / 180, d = Math.atan2(Math.sin(a), Math.cos(a)); html += ` ${Math.abs(d) < 0.4 ? '▲' : d > 0 ? '◀' : '▶'} ${Math.round(Math.hypot(p[0] - me.x, p[1] - me.z))} m`; }
      } else html = `Side goals <b>${mine.filter((g) => g.done).length}</b> of ${mine.length}`;
      html += this.near(game, me);
    }
    if (html !== this.last) this.el.innerHTML = this.last = html;
    this.point(game, S);
  }
  near(game, me) {
    const H = this.hint; if (!H || !me) return ''; const [x, z] = H.spec.at;
    if (game.services.sides.active || Math.hypot(x - me.x, z - me.z) > HINT.within || (H.till != null && game.time > H.till)) { this.hint = null; return ''; }
    if (game.time < this.quiet) { H.till = null; return ''; }
    H.till ??= game.time + HINT.show;
    return `<small>${H.spec.title}: press E at the banner</small>`;
  }
  // the pennant
  point(game, S) {
    const M = this.mark, me = game.world.first('localPlayer', 'body')?.[2].position, cam = game.services.camera?.camera; let to = null, best = MARK.from;
    const busy = !me || !cam || S?.active || game.services.cutscene?.active || game.services.dialogue?.active || game.services.sfx?.music?.action || (game.services.binding?.t != null);
    if (!busy) for (const G of S?.list ?? []) if (!G.done) { const [x, z] = spotOf(G.spec, 'flag'), d = Math.hypot(x - me.x, z - me.z); if (d < best) { best = d; to = { G, x, z, d }; } }
    if (!to || to.d < MARK.near) { M.style.opacity = 0; return; }
    if (this.of !== to.G) { this.of = to.G; const [c, s] = M.querySelectorAll('path'); c.setAttribute('fill', KINDS[to.G.spec.kind].color); s.setAttribute('d', SIGN[to.G.spec.kind]); }
    cam.updateMatrixWorld(); _v.set(to.x, game.service('scenery').ground(to.x, to.z) + MARK.top, to.z).applyMatrix4(cam.matrixWorldInverse); const behind = _v.z > -0.1; _v.applyMatrix4(cam.projectionMatrix);
    const w = innerWidth, h = innerHeight; let x = _v.x, y = _v.y; if (behind) { x = -x; y = -1; }
    const kx = 1 - 2 * MARK.edge / w, ky = 1 - 2 * (MARK.edge + 14) / h, over = Math.max(Math.abs(x) / kx, Math.abs(y) / ky), off = behind || over > 1; if (off && over > 0) { x /= Math.max(over, 1e-3); y /= Math.max(over, 1e-3); }
    M.style.opacity = off ? 0.85 : 0.6; M.style.transform = `translate(${((x + 1) / 2 * w).toFixed(1)}px, ${Math.max(MARK.under, (1 - y) / 2 * h).toFixed(1)}px) translate(-50%, -50%)`;
    const arrow = M.firstChild; arrow.style.display = off ? '' : 'none'; if (off) arrow.style.transform = `rotate(${Math.atan2(-y * h, x * w).toFixed(2)}rad)`;
    const text = `${Math.round(to.d)} m`; if (this.far !== text) M.lastChild.textContent = this.far = text;
  }
}
