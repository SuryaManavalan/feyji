// Getting about for those who come along: the way the player came (trail), what can be walked straight, and a walk at any speed.
import * as THREE from 'three';
import { steer, move, wet } from '../ai/steer.js';

const _o = new THREE.Vector3(), _d = new THREE.Vector3();
const STEP = 0.8, KEEP = 48, WAIST = 0.75;

// where somebody could stand near height y, or null
export function footing(game, x, z, y, up = 1.1, down = 1.3) {
  const g = game.service('physics').raycastDown(x, y + up, z, up + down);
  return g && g.normal.y > 0.7 && !wet(game, g.point.y) ? g.point : null;
}
// straight from a to b on foot: ground all the way, no ledge, no wall
export function clear(game, a, b) {
  const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz), n = Math.max(1, Math.ceil(l / 0.7)); let y = a.y;
  for (let i = 1; i <= n; i++) { const g = footing(game, a.x + dx * i / n, a.z + dz * i / n, y, 0.75, 0.9); if (!g) return false; y = g.y; }
  if (Math.abs(y - (b.y ?? y)) > 1.2) return false;
  if (l < 0.3) return true;
  _d.set(dx, y - a.y, dz); const len = _d.length();
  return !game.service('physics').raycast(_o.copy(a).setY(a.y + WAIST), _d.divideScalar(len), len);
}

// the way the player came, newest last. Not while they are in the air or down in a pit nobody should follow them into
export class Trail {
  points = [];
  update(game, body) {
    const p = body.position, L = this.points.at(-1), pit = game.services.level?.pit ?? -Infinity;
    this.pit = p.y < pit || wet(game, p.y);
    if (!body.grounded || this.pit) return;
    const d = L ? Math.hypot(p.x - L.x, p.z - L.z) : Infinity;
    if (d > 7) this.points.length = 0;                       // put somewhere else
    if (d > STEP) { this.points.push(p.clone()); if (this.points.length > KEEP) this.points.shift(); }
  }
  // the point `back` m before `from` along it, and the way it runs there: {p, x, z}; behind (yaw): which way to go on where it ends
  at(from, back, yaw) {
    let a = from, x = Math.sin(yaw), z = Math.cos(yaw);
    for (let i = this.points.length - 1; i >= 0; i--) {
      const b = this.points[i], l = Math.hypot(a.x - b.x, a.z - b.z); if (l < 0.05) continue;
      x = (a.x - b.x) / l; z = (a.z - b.z) / l;
      if (l >= back) return { p: new THREE.Vector3().lerpVectors(a, b, back / l), x, z };
      back -= l; a = b;
    }
    return { p: new THREE.Vector3(a.x - x * back, a.y, a.z - z * back), x, z, beyond: a };
  }
}

// walk to a point at `speed` m/s (tuned through mover.load, so the gait fits any speed), round what is in the way
export function go(game, id, C, to, speed, opts = {}) {
  const W = game.world, m = W.get(id, 'mover'), t = m.tuning, h = 1 / 60, fast = speed > t.run + 0.3;
  C.speed = Math.max(0.8, Math.min(speed, (C.speed ?? 0.8) + 7 * h)); m.load = fast ? 1 : Math.min(1, C.speed / t.run);
  if (opts.direct) { const p = W.get(id, 'body').position; move(W.get(id, 'intent'), Math.atan2(to.x - p.x, to.z - p.z), 1, opts.face); return null; }
  return steer(game, id, to, { brain: C, arrive: 0.3, maxDrop: 1.6, sprint: fast, ...opts });
}
