// Level positions as seen by someone who has just come ashore: at(inland, right) -> [x, z]; every island lies behind the same beach.
import { BERTH } from '../island/terrain.js';
const c = Math.cos(BERTH.angle), s = Math.sin(BERTH.angle), SHORE = [c * 36, s * 36];
export const at = (a, b = 0) => [SHORE[0] - c * a + s * b, SHORE[1] - s * a - c * b];
// facing (rad, 0 = +z) from one place to another
export const toward = ([ax, az], [bx, bz]) => Math.atan2(bx - ax, bz - az);
// yaw (deg) that turns a temple so that its approach (its own -z) looks from `t` at `from`
export const approach = (t, from) => toward(from, t) * 180 / Math.PI;
// yaw (deg) that turns the camp's open side (its fire end, 20 degrees off its own +x) toward `from`
export const openTo = ([cx, cz], [fx, fz]) => 20 - Math.atan2(fz - cz, fx - cx) * 180 / Math.PI;
export const inlandOf = (x, z) => (SHORE[0] - x) * c + (SHORE[1] - z) * s;
