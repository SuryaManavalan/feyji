// Fire in the dark (simulation), for an island whose hunt has `fires` (content/hunts.js) and whose level names `lamps` [{at: [x, z]}] and `hearths` [[x, z]...].
// Service 'fires': {list: [{p, r, lit, lamp (or a hearth: always lit)}], torch (s left of the flame in the player's hand), max, focus (the unlit lamp in reach),
//   dawn (the sun is up: nobody needs fire any more), at(position) -> is it light there?, lit, of (lamps)}
//   spec: {torch: s, light: m round the flame, lamp: m round a lamp, dazzle: s, bearer: who carries embers, again: s before they have another flame, beaten: s a blow costs}
// The flame burns down; any fire lights it again, and so does the bearer. `interact` at a lamp lights it, and whoever hates the light and stands in it is dazzled.
// Events: fire.lit {fire, n}, fire.out {fire, n}, fire.torch {left, from}, fire.torchOut {}, fire.dawn {}.
import * as THREE from 'three';
import { BoxCollider } from '../../physics/index.js';
import { Brain } from '../components.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const POST = { h: 1.35, half: 0.3, reach: 2.3, warm: 2.4 };       // the lamp's post (m); how near to light it; how near a fire lights the flame again

export class FireSystem {
  phase = 'sim';
  init(game) {
    game.events.on('hunt.start', () => this.open(game));
    game.events.on('quest.flag', ({ flag }) => { if (flag === 'dawn') this.dawn(game); });
    game.events.on('damage', ({ id, source, amount, guarded }) => {                                    // a blow from one of the dark ones beats the flame down
      const F = game.services.fires; if (F && !F.dawn && F.torch > 0 && amount > 0 && !guarded && source != null && game.world.has(id, 'localPlayer') && game.world.get(source, 'brain')?.kind === 'shade') { F.torch = Math.max(0.01, F.torch - F.spec.beaten); game.events.emit('fire.beaten', { left: F.torch }); }
    });
    game.events.on('hunt.respawn', () => { const F = game.services.fires; if (F && !F.dawn) F.torch = F.max; });
  }
  open(game) {
    const spec = game.services.hunt.spec.fires, L = game.services.level; if (!spec || !L?.lamps) return;
    const S = game.service('scenery'), up = ([x, z], y) => new THREE.Vector3(x, S.ground(x, z) + y, z);
    const list = [...L.lamps.map((l) => ({ p: up(l.at, POST.h), r: spec.lamp, lit: false, lamp: true })), ...(L.hearths ?? []).map((h) => ({ p: up(h, 0.4), r: spec.lamp, lit: true, lamp: false }))];
    for (const f of list) if (f.lamp) game.service('physics').add(new BoxCollider(f.p.clone().setY(f.p.y - POST.h / 2), new THREE.Vector3(POST.half, POST.h / 2, POST.half), new THREE.Quaternion()));
    this.me = null; this.cool = 0;
    const F = game.provide('fires', { spec, list, torch: spec.torch, max: spec.torch, focus: null, dawn: false, lit: 0, of: L.lamps.length,
      at: (p) => F.dawn || list.some((f) => f.lit && flat(f.p, p) < f.r) || (F.torch > 0 && !!this.me && flat(this.me, p) < spec.light) });
  }
  set(game, f, lit) {
    const F = game.services.fires; if (f.lit === lit) return; f.lit = lit; F.lit = F.list.filter((x) => x.lamp && x.lit).length;
    game.events.emit(lit ? 'fire.lit' : 'fire.out', { fire: f, n: F.lit, of: F.of });
    if (lit) for (const [, B, b] of game.world.query('brain', 'body')) if (B.kind === 'shade' && flat(b.position, f.p) < f.r) B.mem.dazzle = F.spec.dazzle;
  }
  dawn(game) {
    const F = game.services.fires; if (!F || F.dawn) return; F.dawn = true; F.focus = null;
    for (const [id, B] of [...game.world.query('brain')]) if (B.kind === 'shade') game.world.add(id, 'brain', Brain('scared', {}));       // by day they are as frightened as anybody
    game.events.emit('fire.dawn', {});
  }
  update(game, h) {
    const F = game.services.fires; if (!F || F.dawn || game.services.cutscene?.active) return;
    const P = game.world.first('localPlayer', 'body', 'intent'); if (!P) return;
    const [id, , body, I] = P; this.me = body.position; F.focus = null; if (game.world.get(id, 'health')?.dead) return;
    const was = F.torch; F.torch = Math.max(0, F.torch - h); this.cool = Math.max(0, this.cool - h);
    if (was > 0 && F.torch === 0) game.events.emit('fire.torchOut', {});
    const again = (from) => { if (F.max - F.torch > 3) game.events.emit('fire.torch', { left: F.max, from }); F.torch = F.max; };
    if (F.list.some((f) => f.lit && flat(f.p, body.position) < POST.warm)) again('fire');
    else if (F.torch < F.max * 0.3 && this.cool <= 0) for (const [, a, b] of game.world.query('archetype', 'body', 'companion')) if (a.id === F.spec.bearer && flat(b.position, body.position) < 8) { this.cool = F.spec.again; again('bearer'); break; }
    F.focus = F.list.find((f) => !f.lit && flat(f.p, body.position) < POST.reach) ?? null;
    if (F.focus && F.torch > 0 && I.pressed.has('interact')) { I.pressed.delete('interact'); this.set(game, F.focus, true); F.focus = null; }
  }
}
