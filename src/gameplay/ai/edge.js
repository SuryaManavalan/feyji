// Nobody goes off an edge or into deep water of their own will: they feel all round for a drop, keep to this side of it and shy away. (Knocked over one is
// another matter.) Run after whatever wrote the Intent. e: its memory {n, x, z}, one per character
import { dropAhead } from './steer.js';

const EVERY = 4;                                              // steps between two looks round for an edge
export function edge(game, id, I, body, m, e) {
  if (m.mantling || m.stagger || m.push) return;
  e.n ??= id % EVERY; e.x ??= 0; e.z ??= 0;
  if (++e.n >= EVERY) {
    e.n = 0; e.x = e.z = 0; const far = body.radius + 0.55 + Math.min(1, Math.hypot(body.velocity.x, body.velocity.z) * 0.16);
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; if (dropAhead(game, body, a, far, 3.1)) { e.x += Math.sin(a); e.z += Math.cos(a); } }
    const l = Math.hypot(e.x, e.z); if (l > 0.3) { e.x /= l; e.z /= l; } else e.x = e.z = 0;
  }
  if (!e.x && !e.z) return;
  const c = Math.cos(I.aimYaw), s = Math.sin(I.aimYaw); let wx = I.move.y * s - I.move.x * c, wz = I.move.y * c + I.move.x * s; const into = Math.max(0, wx * e.x + wz * e.z) + 0.35;       // what of it leads over; and a little back
  wx -= e.x * into; wz -= e.z * into; I.move.set(wz * s - wx * c, wx * s + wz * c); I.held.delete('sprint'); I.pressed.delete('jump');
}
