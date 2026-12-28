// A fight: friends can't be hurt and don't fight, so they get out of it. Each runs to a hiding place away from whoever is nearest (ai/cover.js: behind rocks,
// walls, trunks, in bushes), crouches there and rises now and then to look how it goes. When it has been calm for a while they come back.
import * as THREE from 'three';
import { COMPANION } from '../tuning.js';
import { findCover } from '../ai/cover.js';
import { rand, stop } from '../ai/steer.js';
import { footing, go } from './walk.js';

const F = COMPANION.fight, flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const IDLE = new Set([null, undefined, 'calm', 'wary', 'hide', 'scurry', 'stalk']);      // what an islander does when it isn't fighting (ai/behaviors)

// is there a fight round the player? -> the enemies in it (empty: none)
export class Alarm {
  hurtAt = -99; until = -99; foes = [];
  init(game) { game.events.on('damage', ({ id, source }) => { const W = game.world, me = W.first('localPlayer')?.[0]; if (me != null && (id === me ? source != null : source === me && !W.has(id, 'friend'))) this.hurtAt = game.time; }); }
  update(game, pb) {
    const W = game.world, hot = game.time - this.hurtAt < F.memory; this.foes.length = 0; let on = false;
    for (const [id, b, h] of W.query('body', 'health')) {
      if (h.dead || W.has(id, 'friend') || W.has(id, 'localPlayer') || !(W.has(id, 'npc') || W.has(id, 'quarry'))) continue;
      const d = flat(b.position, pb.position); if (d > F.near * 1.6 || Math.abs(b.position.y - pb.position.y) > 6) continue;
      this.foes.push(b); if (d < F.near && (hot || !IDLE.has(W.get(id, 'brain')?.state))) on = true;
    }
    if (on) this.until = game.time + F.calm;
    return game.time < this.until;
  }
}

export function hide(game, id, C, body, I, S) {
  const p = body.position, now = C.time, foes = S.alarm.foes; let foe = null, near = Infinity;
  for (const b of foes) { const d = flat(b.position, p); if (d < near) { near = d; foe = b; } }
  if (foe) C.threat = foe.position.clone();
  const K = (C.cover ??= { since: now, wait: 0.1 + rand(C.nav) * 0.5, spot: null, there: false, look: 0 });
  if (now - K.since < K.wait) { stop(I); if (C.threat) I.aimYaw = Math.atan2(C.threat.x - p.x, C.threat.z - p.z); return; }      // a moment to see what is going on
  if (!K.spot || (now > K.again && (near < F.keep || (K.there && flat(p, K.spot) > 1.5) || (!K.there && now > K.late)))) pick(game, id, C, p, foes, S);
  const left = flat(K.spot, p);
  if (!K.there && left > 0.45) { const w = go(game, id, C, K.spot, 6.5, { arrive: 0.4 }); if (w?.mode === 'stuck' && near > F.keep) { K.spot = p.clone(); K.there = true; } return; }
  if (!K.there) { K.there = true; K.look = now + F.glance[0] * rand(C.nav); }
  stop(I); C.speed = null; const t = C.threat ?? S.pb.position; I.aimYaw = Math.atan2(t.x - p.x, t.z - p.z);
  if (now > K.look + F.look) K.look = now + F.glance[0] + rand(C.nav) * (F.glance[1] - F.glance[0]);
  if (now < K.look || near < F.keep) I.held.add('crouch');                                    // else up for a look
}
function pick(game, id, C, p, foes, S) {
  const K = C.cover, t = C.threat ?? S.pb.position, avoid = [{ x: S.pb.position.x, z: S.pb.position.z, r: F.keep }, ...foes.map((b) => ({ x: b.position.x, z: b.position.z, r: F.keep + 1 }))];
  for (const [o, , c] of S.all) if (o !== id && c.cover?.spot) avoid.push({ x: c.cover.spot.x, z: c.cover.spot.z, r: COMPANION.room });
  const best = findCover(game, id, { eye: new THREE.Vector3(t.x, t.y + 1.6, t.z) }, { radius: F.cover, maxDrop: 1.4, mem: C.nav, avoid, on: (q) => !!footing(game, q.x, q.z, q.y, 0.5, 0.5) });
  Object.assign(K, { spot: best?.point ?? p.clone(), there: !best, again: C.time + F.again, late: C.time + 7 });
}
