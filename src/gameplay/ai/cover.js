// Hiding spots: candidate places to crouch, scored against the threat's eyes.
// Candidates: inside nearby foliage volumes (bushes, ferns, reeds: world/foliage.js), on the far side of nearby
// solid scenery from the threat (rocks, ruins, trunks, tents), and a ring of plain spots as a fallback.
// Score (mode 'away': scurry off to hide; 'toward': the next cover on the way in, for stalking; 'flee': where to
// run while chased: distance gained first, breaking line of sight a little):
//   hidden      (1 - exposure of a crouched body there, from the threat's eye; solid blocks, leaves dim) x 10
//   away:       metres gained from the threat x 0.25, passing the threat -6 (the nearest good cover wins)
//   toward:     metres closed on the threat x 0.6 (must close at least 1.5 m), ending inside `near` m -4
//   a straight run there +1.5;  distance travelled -0.35 per metre
// Spots it couldn't stand on, under water, too high to climb or a long drop down are skipped.
import * as THREE from 'three';
import { clarity } from './perception.js';
import { rand, wet } from './steer.js';

const _h = new THREE.Vector3(), _d = new THREE.Vector3();
const CROUCH = [0.35, 0.8];                            // heights of a crouched body (m)

// how much of a crouched body at `spot` shows to an eye (0 hidden .. 1 plain view)
export function exposureAt(game, eye, spot) {
  let s = 0;
  for (const y of CROUCH) s += clarity(game, eye, _h.set(spot.x, spot.y + y, spot.z));
  return s / CROUCH.length;
}

function candidates(game, p, threatEye, r, mem) {
  const out = [];
  for (const v of game.services.foliage?.around(p, r) ?? []) out.push({ x: v.centre.x, z: v.centre.z, kind: 'foliage' });
  for (const it of game.services.scenery?.placements?.() ?? []) {
    if (it.gone || !it.colliders?.length || it.reach < 0.4 || Math.hypot(it.p.x - p.x, it.p.z - p.z) > r) continue;
    const away = _d.set(it.p.x - threatEye.x, 0, it.p.z - threatEye.z).normalize(), k = Math.min(it.reach, 2.5) * 0.7 + 0.45;
    out.push({ x: it.p.x + away.x * k, z: it.p.z + away.z * k, kind: 'behind' });
  }
  const jitter = rand(mem) * Math.PI * 2;
  for (const d of [4, 8, 12]) for (let k = 0; k < 12; k++) {
    const a = jitter + (k / 12) * Math.PI * 2;
    out.push({ x: p.x + Math.sin(a) * d, z: p.z + Math.cos(a) * d, kind: 'open' });
  }
  return out;
}

// avoid: [{x, z, r}] to keep out of, on(point): one more thing the spot has to be good for
// threat: a view (perception.viewOf) -> { point, exposure, kind, score } | null
export function findCover(game, id, threat, { mode = 'away', radius = 14, near = 2.5, maxDrop = 3.5, mem = {}, exclude = null, avoid = null, on = null } = {}) {
  const W = game.world, body = W.get(id, 'body'), physics = game.service('physics'), M = W.get(id, 'mover').tuning.mantle;
  const p = body.position, e = threat.eye, d0 = Math.hypot(p.x - e.x, p.z - e.z);
  let best = null;
  for (const c of candidates(game, p, e, radius, mem)) {
    const run = Math.hypot(c.x - p.x, c.z - p.z);
    if (avoid?.some((a) => Math.hypot(c.x - a.x, c.z - a.z) < a.r)) continue;
    if (run < 1.0 || (exclude && Math.hypot(c.x - exclude.x, c.z - exclude.z) < 1.0)) continue;
    const g = physics.raycastDown(c.x, p.y + M.max + 0.5, c.z, M.max + 0.5 + maxDrop);
    if (!g || g.normal.y < 0.7 || wet(game, g.point.y) || g.point.y - p.y > M.max || (on && !on(g.point))) continue;
    const spot = g.point.clone(), ex = exposureAt(game, e, spot), d1 = Math.hypot(spot.x - e.x, spot.z - e.z);
    const straight = !physics.raycast(_h.copy(p).setY(p.y + 1.0), _d.set(c.x - p.x, 0, c.z - p.z).normalize(), run);
    if (mode === 'flee') {
      const toward = _d.set(c.x - p.x, 0, c.z - p.z).normalize().dot(new THREE.Vector3(e.x - p.x, 0, e.z - p.z).normalize());
      if (run < 4) continue;
      const score = (d1 - d0) * 1.0 + (1 - ex) * 1.5 + (straight ? 2 : 0) - (toward > 0.3 ? 8 : 0);
      if (!best || score > best.score) best = { point: spot, exposure: ex, kind: c.kind, score };
      continue;
    }
    let score = (1 - ex) * 10 + (straight ? 1.5 : 0) - run * 0.35;
    if (mode === 'away') {
      const toward = _d.set(c.x - p.x, 0, c.z - p.z).normalize().dot(new THREE.Vector3(e.x - p.x, 0, e.z - p.z).normalize());
      score += (d1 - d0) * 0.25 - (toward > 0.5 && d0 < run + 3 ? 6 : 0);
    } else {
      if (d0 - d1 < 1.5) continue;
      score += (d0 - d1) * 0.6 - (d1 < near ? 4 : 0);
    }
    if (!best || score > best.score) best = { point: spot, exposure: ex, kind: c.kind, score };
  }
  return best;
}
