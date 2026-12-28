// Side goals (content/sides.js; simulation). Service 'sides': {list: [{spec, done}], focus (one whose flag is in reach), active}
//   active {spec, t (s), i (next ring, wave, blocks in the circle...), n (of how many), left (s) or null, foes: Set of ids, hit: Set of bells, out (s outside)}
// `interact` at the flag starts one; one at a time; dying, or running out of time, loses it and it can be tried again. A finished one is kept in the purse (`found`).
// Events: side.near {spec}, side.start {spec}, side.step {spec, i, n}, side.done {spec, coins, fast}, side.lost {spec, why}, side.all {coins}.
// The enemies it calls are not quarry, the hunt doesn't count them; except those of a goal that belongs to the story (`story: true`). They are part of the island's total from the
// start (modes/hunt.js), each comes once: losing the goal or finishing it leaves the living where they are, and another try goes on from there.
import * as THREE from 'three';
import { SIDES, SIDE, DRUM_BOX, spotOf, foesOf } from '../../content/sides.js';
import { BoxCollider } from '../../physics/index.js';
import { spawnNpc } from '../ai/index.js';
import { despawn } from '../spawn.js';
import { Health } from '../components.js';

const flat = (p, [x, z]) => Math.hypot(p.x - x, p.z - z);
const _d = new THREE.Vector3(), _c = new THREE.Vector3(), _seg = new THREE.Line3();

export class SideSystem {
  phase = 'sim';
  constructor({ table = SIDES } = {}) { this.table = table; }
  init(game) {
    this.S = game.provide('sides', { list: [], focus: null, active: null, table: this.table });
    game.events.on('hunt.lost', () => this.lose(game, 'You were killed'));
    game.events.on('binding.start', () => this.lose(game, 'The spirit is breaking free'));
  }
  open(game) {
    const id = game.services.hunt?.spec.id; if (!id || !game.services.scenery) return;
    this.id = id; const found = game.services.purse?.found ?? [];
    this.S.list = (this.table[id] ?? []).map((spec) => ({ spec, done: !spec.story && found.includes(spec.id), told: false }));
    for (const { spec } of this.S.list) if (spec.kind === 'waves') { const [x, z] = spotOf(spec, 'drum'), y = game.service('scenery').ground(x, z); game.service('physics').add(new BoxCollider(new THREE.Vector3(x, y + DRUM_BOX[1], z), new THREE.Vector3(...DRUM_BOX), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(spec.at[0] - x, spec.at[1] - z)))); }
  }
  ground(game, x, z) { return game.service('physics').raycastDown(x, game.service('scenery').ground(x, z) + 1.6, z, 4)?.point.y ?? game.service('scenery').ground(x, z); }
  start(game, G) {
    const s = G.spec, A = this.S.active = { spec: s, G, t: 0, i: 0, n: s.points ? s.points.length * (s.laps ?? 1) : (s.bells ?? s.waves)?.length ?? s.n, left: s.kind === 'race' || s.kind === 'guard' ? s.time : null, foes: new Set(), hit: new Set(), out: 0, coming: 0, called: 0, rest: 1.5 };
    if (s.story && G.called) { A.called = G.called; A.i = s.kind === 'waves' ? Math.min(A.n - 1, G.called - 1) : 0; for (const f of G.foes) if (game.world.has(f, 'body') && !game.world.get(f, 'health')?.dead) A.foes.add(f); }      // another try: the dead stay dead
    if (s.kind === 'bells') A.at = s.bells.map(([x, z, h]) => new THREE.Vector3(x, game.service('scenery').ground(x, z) + h, z));
    game.events.emit('side.start', { spec: s }); return A;
  }
  async call(game, A, kinds) {
    A.coming++; const story = A.spec.story, G = A.G; if (story) { G.called = A.called + 1; game.services.hunt.called += kinds.length; } const n = A.called++, [cx, cz] = A.spec.at, sea = game.services.water?.level ?? -1e9, y0 = this.ground(game, cx, cz), spots = [];
    for (let k = 0; k < 24 && spots.length < kinds.length; k++) {
      const a = n * 1.9 + k * 2.4, r = SIDE.spawn[0] + (k % 5) / 4 * (SIDE.spawn[1] - SIDE.spawn[0]), x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r, y = this.ground(game, x, z);
      if (y > sea - 0.25 && Math.abs(y - y0) < 1.6) spots.push(new THREE.Vector3(x, y + 0.05, z));
    }
    await Promise.all(kinds.map(async (k, i) => {
      const p = spots[i % Math.max(1, spots.length)] ?? new THREE.Vector3(cx + i, y0, cz + 6), hp = game.registry('character').get(k).health ?? 60;
      const id = await spawnNpc(game, k, { position: p, facing: Math.atan2(cx - p.x, cz - p.z), tags: { side: {}, ...(story ? { quarry: {} } : {}), health: Health(hp, { corpse: 12 }) } });
      if (story) { (G.foes ??= new Set()).add(id); if (this.S.active?.G === G) this.S.active.foes.add(id); } else if (this.S.active !== A) { despawn(game, id); return; }
      A.foes.add(id); const B = game.world.get(id, 'brain'); if (B) B.mem.woken = true;
    }));
    A.coming--;
  }
  end(game) { const A = this.S.active; this.S.active = null; if (A && !A.spec.story) for (const id of A.foes) if (game.world.has(id, 'body') && !game.world.get(id, 'health')?.dead) despawn(game, id); }
  lose(game, why) { const A = this.S.active; if (!A) return; this.end(game); game.events.emit('side.lost', { spec: A.spec, why }); }
  win(game) {
    const A = this.S.active, s = A.spec, fast = !!s.fast && A.t <= s.fast, coins = Math.round(s.coins * (fast ? 1.5 : 1)), purse = game.services.purse;
    A.G.done = true; this.end(game); if (!s.story) purse?.keep?.(s.id); purse?.earn(coins); game.events.emit('side.done', { spec: s, coins, fast, time: A.t, missing: s.story ? foesOf(s) - s.waves.slice(0, A.called).reduce((n, w) => n + (s.kind === 'guard' ? w[1] : w).length, 0) : 0 });
    if (this.S.list.every((g) => g.done)) { purse?.earn(SIDE.all); game.events.emit('side.all', { coins: SIDE.all }); }
  }
  step(game) { const A = this.S.active; A.i++; game.events.emit('side.step', { spec: A.spec, i: A.i, n: A.n }); if (A.i >= A.n) this.win(game); }
  update(game, h) {
    if (!this.id) this.open(game);
    const S = this.S, P = game.world.first('localPlayer', 'body', 'intent'); if (!P || game.services.cutscene?.active) return;
    const [id, , body, I] = P, dead = game.world.get(id, 'health')?.dead; S.focus = null; if (dead) return;
    if (!S.active) {
      if (game.services.binding?.t != null) return;
      for (const G of S.list) {
        if (G.done) continue; const d = flat(body.position, G.spec.at);
        if (d < SIDE.notice && !G.told) { G.told = true; game.events.emit('side.near', { spec: G.spec }); }
        if (d < SIDE.reach) S.focus = G;
      }
      if (S.focus && I.pressed.has('interact') && game.services.dialogue?.focus == null) { I.pressed.delete('interact'); this.start(game, S.focus); S.focus = null; }
      return;
    }
    const A = S.active, s = A.spec, sea = game.services.water?.level; A.t += h;
    for (const f of [...A.foes]) {                                                    // the dead, and who fell into the sea
      const b = game.world.get(f, 'body'), H = game.world.get(f, 'health');
      if (!b || !H || H.dead) A.foes.delete(f); else if (sea != null && b.position.y < sea - 0.8) game.events.emit('damage', { id: f, source: id, amount: 1e6, knockback: false, dir: { x: 0, z: 0 }, kind: 'drown', weapon: 'sea' });
    }
    if (A.called && !A.coming && !A.foes.size && A.calm !== A.called) { A.calm = A.called; const H = game.world.get(id, 'health'); if (H) H.hp = Math.min(H.max, H.hp + SIDE.breath); }
    this[s.kind](game, A, s, h, body);
    if (S.active === A && A.left != null && s.kind !== 'guard' && A.left <= 0) this.lose(game, 'Too slow');
  }
  race(game, A, s, h, body) { A.left -= h; if (flat(body.position, s.points[A.i % s.points.length]) < SIDE.ring) this.step(game); }
  bells(game, A, s, h) {
    if (A.left != null) A.left -= h;
    for (const [, P] of game.world.query('projectile')) A.at.forEach((p, i) => {
      if (A.hit.has(i) || this.S.active !== A) return;
      _seg.set(P.prev, _d.copy(P.pos)).closestPointToPoint(p, true, _c); if (_c.distanceTo(p) > SIDE.bell) return;
      A.hit.add(i); A.left ??= s.time; game.events.emit('side.bell', { point: p, i: A.hit.size }); this.step(game);
    });
  }
  carry(game, A, s) {
    if ((A.look = (A.look ?? 0) + 1) % 15) return;
    const held = new Set([...game.world.query('dragging')].map(([, d]) => d.thing).filter(Boolean)); let n = 0;
    for (const t of new Set([...game.service('destruction').things, ...game.service('scenery').placements()])) if (!t.gone && !t.gen && !held.has(t) && /^(ruins|basalt)\/block/.test(t.id) && !t.becomes && flat(t.body?.position ?? t.p, s.at) < s.r) n++;
    if (n !== A.i) { A.i = n; game.events.emit('side.step', { spec: s, i: n, n: A.n }); } if (n >= A.n) this.win(game);
  }
  waves(game, A, s, h) {
    if (A.coming || A.foes.size) { A.rest = 2; return; }
    if (A.called > A.i) { this.step(game); return; }
    if ((A.rest -= h) <= 0) this.call(game, A, s.waves[A.i]);
  }
  guard(game, A, s, h, body) {
    const inside = flat(body.position, s.at) < s.r; A.out = inside ? 0 : A.out + h; if (inside) A.left -= h;
    const past = s.time - A.left; while (A.called < s.waves.length && past >= s.waves[A.called][0]) this.call(game, A, s.waves[A.called][1]);
    if (A.out > SIDE.leave) this.lose(game, 'You left it alone too long'); else if (A.left <= 0) this.win(game);
  }
}
