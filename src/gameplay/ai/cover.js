// Where to run to: sample standing spots around the NPC and score them against the threat's view.
//   hidden from the threat's eyes (behind something, or off its screen)   +8
//   further from the threat than now                                       +0.6 per metre gained
//   a straight run there (nothing in the way at chest height)              +2
//   high ground (a ledge it can climb onto)                                +1
//   the way there passes the threat                                        -6
//   distance                                                               -0.15 per metre
// Spots it couldn't stand on, under water, or a long drop down are skipped.
import * as THREE from 'three';
import { hiddenFrom } from './perception.js';
import { rand, wet } from './steer.js';

const _d = new THREE.Vector3(), _c = new THREE.Vector3(), _h = new THREE.Vector3();

// threat: a view (perception.viewOf). -> { point, hidden, score } | null
export function findCover(game, id, threat, { radii = [4, 8, 13], dirs = 16, maxDrop = 3.5, mem = {} } = {}) {
  const W = game.world, body = W.get(id, 'body'), physics = game.service('physics'), M = W.get(id, 'mover').tuning.mantle;
  const p = body.position, away0 = Math.hypot(p.x - threat.eye.x, p.z - threat.eye.z);
  const toThreat = _c.set(threat.eye.x - p.x, 0, threat.eye.z - p.z).normalize().clone();
  const jitter = rand(mem) * Math.PI * 2;
  let best = null;
  for (const r of radii) for (let k = 0; k < dirs; k++) {
    const a = jitter + (k / dirs) * Math.PI * 2, dir = _d.set(Math.sin(a), 0, Math.cos(a));
    const g = physics.raycastDown(p.x + dir.x * r, p.y + M.max + 0.5, p.z + dir.z * r, M.max + 0.5 + maxDrop);
    if (!g || g.normal.y < 0.7 || wet(game, g.point.y)) continue;                     // not standable, or under water
    const spot = g.point.clone(), rise = spot.y - p.y;
    if (rise > M.max) continue;                                                       // can't get up there
    const hidden = hiddenFrom(game, threat, _h.copy(spot).setY(spot.y + 1.0)) && hiddenFrom(game, threat, _h.copy(spot).setY(spot.y + 0.4));
    const gained = Math.hypot(spot.x - threat.eye.x, spot.z - threat.eye.z) - away0;
    const straight = !physics.raycast(_h.copy(p).setY(p.y + 1.0), dir, r);
    const past = dir.dot(toThreat) > 0.5 && away0 < r + 3;
    const score = (hidden ? 8 : 0) + gained * 0.6 + (straight ? 2 : 0) + (rise > 0.4 ? 1 : 0) - (past ? 6 : 0) - r * 0.15;
    if (!best || score > best.score) best = { point: spot, hidden, score };
  }
  return best;
}
