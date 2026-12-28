// The king's great temple, after Angkor (kits `angkor` and `angkor_high`: assets/environment/angkor/spec.py): two gates with their moats, a
// round court, and behind it a terraced mountain of galleries under five lotus-bud towers. Models face their own +z here, so `yaw: 180`
// looks back at the one who arrives. Everything is an instanced module with plain box colliders.
import { at, approach } from '../levels/axis.js';

export const GATE1 = 22, GATE2 = [42, -4], MOAT = 36.6;                   // metres inland (, to the right): content/hunts.js has its steps there
export const TOP = 1.0;                                                   // the shrine's terrace; the crystal is dragged up its steps
const HIGH = 3.6, BAY = 2.75, WALL = 2.89, K = 0.92;                      // a terrace's height, a gallery bay, a terrace wall; the galleries up there are a little smaller
const FRONT = 8.0, BACK = 29.5, HALF = 14.45, FRONT2 = 16.4, BACK2 = 28.4, HALF2 = 7.5;                    // the two terraces, in the temple's own metres

// what the land needs for it (levels/king.js)
const P = (...L) => L.map(([a, b]) => at(a, b)), site = (id, a, b, r, h, o = {}) => { const [x, z] = at(a, b); return { id, x, z, r, h, ...o }; };
export const SITES = [site('gate1', GATE1, 0, 6.5, 0.1), site('bank', 31.5, -4, 3.4, 0.3), site('gate2', ...GATE2, 8, 0.3, { bare: true }), site('mountain', 107, 0, 18.5, 0.7)];
export const MOATS = [
  ...[1, -1].map((s) => ({ line: P([22, s * 11.6], [23.5, s * 22], [21, s * 38], [s > 0 ? 28 : 20, s * 75]), half: 2.9, floor: -2.3 })),
  { line: P([46, 71], [41, 34], [43.5, 18], [41.5, 8], [MOAT, 3.5], [MOAT, -11.5], [41.5, -16], [43.5, -26], [41, -42], [38, -79]), half: 2.1, floor: -2.3 }];
// earth banks under both ends of the causeway: a cliff's edge right under a deck would push a walker back (steep ground pushes sideways)
export const BANKS = [[33.6, 36.4], [40.3, 37.4]].map(([a, b]) => ({ from: at(a, GATE2[1]), to: at(b, GATE2[1]), top: 1.88, floor: -0.8, half: 1.7 }));
export const WAY = [[2, -1], [10, 1], [18, 0], [26, 0], [30, -1.5], [33.5, -4], [46.5, -4], [48, -2], [62, 0], [80, 0]];
export const KEEP = [[22, 8, 4], [22, -8, 4], [42, 5, 4.5], [42, -13, 4.5], [MOAT, -4, 5], [16, 0, 4.5], [54, 0, 7], [90, 12, 7], [90, -12, 7]];

export function gates(S, ground) {
  const across = approach(at(40, 0), at(20, 0)), made = [];
  const frame = (a, b) => { const [x, z] = at(a, b); return S.at(x, z, across, ground(x, z)); };
  // the first: half down, a fig has it; the king's people have closed it with stakes
  const A = frame(GATE1, 0);
  A.put('angkor_high/gate_ruin', 0, 0, { yaw: 180, y: -0.02 });
  A.put('angkor/gallery_ruin', -4.62, 0, { yaw: 0 }); A.put('angkor/gallery_ruin', -7.36, 0.1, { yaw: 0, y: -0.10, tilt: [1.5, 0] });
  A.put('angkor/gallery_window', 4.62, 0, { climb: false }); A.put('angkor/gallery_ruin', 7.36, 0, { y: -0.03 });
  A.put('camp_king/palisade_a', 0, -0.9, { yaw: 180, scale: 1.1, climb: false });
  A.put('angkor/giant_stones', 5.2, -3.6, { onGround: true, yaw: 40, scale: 0.8, y: -0.1 });
  A.put('angkor/naga_head', 3.3, -4.6, { onGround: true, yaw: 168, scale: 0.92, tilt: [0, 4] }); A.put('angkor/lion_broken', -3.4, -4.4, { onGround: true, yaw: 196, y: -0.08 });
  // the second: the outer gallery with the great gate, over the moat by a causeway between nagas
  const B = frame(...GATE2);
  B.put('angkor_high/gate_great', 0, 0, { yaw: 180, y: -0.02 });
  for (const s of [-1, 1]) { B.put('angkor/gallery_window', s * 4.62, 0); B.put(s < 0 ? 'angkor/gallery_window' : 'angkor/gallery', s * 7.36, 0, { y: -0.012 }); }
  B.put('camp_king/palisade_b', 0, -0.9, { yaw: 180, scale: 1.1, climb: false });
  const z0 = MOAT - GATE2[0];
  for (const [i, k] of [-1, 0, 1].entries()) B.put('angkor/causeway', 0, z0 + k * 2.6 - 0.35, { y: 0.03 + (i % 2) * 0.008, yaw: 180 * (i & 1) });
  for (const s of [-1, 1]) {
    for (const k of [-0.5, 0.5]) if (s < 0 || k > 0) B.put('angkor/naga_rail', s * 2.28, z0 + 0.15 + k * 2.62, { yaw: 90, y: 0.03 });                         // one length has gone into the water
    B.put('angkor/naga_head', s * 2.32, z0 - 3.9, { yaw: 180, y: 0.0 });
  }
  B.put('angkor/lion', -3.0, 3.1, { onGround: true, y: -0.05 }); B.put('angkor/lion_broken', 3.0, 3.1, { onGround: true, yaw: -8, y: -0.05 });       // on the court's side
  for (const s of [-1, 1]) B.put('camp_king/brazier_b', s * 2.0, -3.1, { yaw: 50 * s });
  return made;
}

// the round court: lotus pillars all the way round, open toward the gate and the temple
export function court(S, { x, z }, temple) {
  const front = Math.atan2(temple.z - z, temple.x - x), KIND = ['court_pillar', 'court_pillar_broken', 'court_pillar', 'court_pillar', 'court_pillar_broken'];
  for (let i = 0; i < 14; i++) {
    const w = (i / 14) * Math.PI * 2 + 0.22, off = Math.abs(((w - front + Math.PI * 5) % (Math.PI * 2)) - Math.PI);
    if (off < 0.5 || Math.PI - off < 0.5) continue;
    S.place(`angkor/${KIND[i % 5]}`, x + Math.cos(w) * 15.5, z + Math.sin(w) * 15.5, { yaw: i * 47, tilt: [((i * 7) % 5) - 2, ((i * 3) % 5) - 2], scale: 0.94 + (i % 3) * 0.05 });
  }
}

export function greatTemple(S, T) {
  const F = T.frame, put = (id, x, z, o) => F.put(`angkor/${id}`, x, z, o), high = (id, x, z, o) => F.put(`angkor_high/${id}`, x, z, o), sides = [-1, 1];
  // --- the shrine's terrace: low plinth, wide steps along the front, paved right up to the mountain
  for (const x of [-3, 0, 3]) put('stair_wide', x, -6.0, { yaw: 180 });
  for (const s of sides) {
    put('plinth', s * 5.75, -5.1, { yaw: 180 }); put('plinth_corner', s * 6.72, -4.75, { y: 0.01 });
    for (let i = 0; i < 5; i++) put('plinth', s * 7.05, -3.2 + i * WALL * 0.83, { yaw: 90 * s, y: -0.006 * (i & 1) });
    put(s < 0 ? 'lion' : 'lion', s * 5.3, -4.55, { yaw: 180 + s * 6, y: TOP });
    put('naga_head', s * 7.6, -8.6, { yaw: 180 - s * 14, onGround: true, y: -0.03 }); put('naga_rail', s * 7.55, -6.6, { yaw: 90, onGround: true, y: -0.02 });
  }
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) put('floor', (i - 2) * 2.82, -3.72 + j * 2.62, { y: TOP + 0.012 * ((i + j) & 1), yaw: 90 * ((i * 3 + j) & 3) });

  // --- the first terrace of the mountain
  put('stair_steep', 0, FRONT - 1.15, { yaw: 180, y: TOP });
  for (const s of sides) {
    for (let k = 0; k < 4; k++) put('terrace_wall', s * (3.0 + k * WALL), FRONT, { yaw: 180, y: 0.004 * (k & 1) });
    for (const z of [FRONT + 0.95, BACK - 0.95]) put('terrace_corner', s * (HALF - 0.95), z, { y: 0.01, yaw: 90 });
    for (let k = 0; k < 6; k++) put('terrace_wall', s * HALF, 11.5 + k * WALL, { yaw: 90 * s, y: 0.004 * (k & 1) });
  }
  for (let k = -4; k <= 4; k++) put('terrace_wall', k * WALL, BACK, { y: 0.004 * (k & 1) });
  for (let i = 0; i < 10; i++) for (let j = 0; j < 8; j++) {
    const x = (i - 4.5) * 2.86, z = FRONT + 1.5 + j * 2.65; if (Math.abs(x) < HALF2 - 1.6 && z > FRONT2 + 1.6) continue;                                           // under the second terrace
    put('floor', x, z, { y: HIGH + 0.012 * ((i + j) & 1), yaw: 90 * ((i + j * 3) & 3) });
  }
  // --- its gallery: a gate in the middle, pillars to the court, windows to the sides, pavilions on the corners
  const Z = FRONT + 2.4, X = HALF - 2.4, bay = BAY * K, G = 2.34;
  high('gate_great', 0, Z, { yaw: 180, y: HIGH, scale: 0.72 });
  const row = [['gallery', 'gallery', 'gallery_window'], ['gallery', 'gallery_ruin', 'gallery']];
  for (const s of sides) {
    for (let i = 0; i < 3; i++) put(row[(s + 1) / 2][i], s * (G + bay * (i + 0.5)), Z, { yaw: 180, y: HIGH + 0.004 * (i & 1), scale: K });
    for (const z of [Z, BACK - 2.4]) high('gallery_corner', s * X, z, { y: HIGH, scale: K, yaw: z === Z ? 0 : 90 });
    for (let i = 0; i < 5; i++) put(i === 3 && s > 0 ? 'gallery_ruin' : i % 2 ? 'gallery_window' : 'gallery', s * X, Z + 2.12 + bay * (i + 0.5) - 0.04 * i, { yaw: i % 2 || i === 3 ? -90 * s : 90 * s, y: HIGH + 0.004 * (i & 1), scale: K });
  }
  // --- the second terrace and the five towers
  put('stair_steep', 0, FRONT2 - 1.15 * 1.385, { yaw: 180, y: HIGH, scale: HIGH / 2.6 });
  for (const s of sides) {
    put('terrace_wall', s * 3.75, FRONT2, { yaw: 180, y: HIGH }); 
    for (const z of [FRONT2 + 0.95, BACK2 - 0.95]) put('terrace_corner', s * (HALF2 - 0.95), z, { y: HIGH + 0.01, yaw: 90 });
    for (let k = 0; k < 3; k++) put('terrace_wall', s * HALF2, 19.5 + k * WALL, { yaw: 90 * s, y: HIGH + 0.004 * (k & 1) });
  }
  for (let k = -1.5; k <= 1.5; k++) put('terrace_wall', k * WALL, BACK2, { y: HIGH + 0.004 * ((k + 1.5) & 1) });
  for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) put('floor', (i - 2) * 2.98, FRONT2 + 1.45 + j * 2.95, { y: HIGH * 2 + 0.012 * ((i + j) & 1), yaw: 90 * ((i + j) & 3) });
  const up = HIGH * 2, mid = (FRONT2 + BACK2) / 2;
  put('terrace_corner', 0, mid, { y: up + 2.3 - HIGH * 2.2, scale: 2.2 });                                                          // a third step under the middle one: its foot is inside the terrace
  high('tower_great', 0, mid, { y: up + 2.28, scale: 1.08 });
  high('tower', -5.0, FRONT2 + 2.55, { y: up, yaw: 180, scale: 1.12 }); high('tower_broken', 5.0, FRONT2 + 2.55, { y: up, yaw: 90, scale: 1.12 });
  high('tower', -5.0, BACK2 - 2.55, { y: up, yaw: 90, scale: 1.08 }); high('tower', 5.0, BACK2 - 2.55, { y: up, yaw: 270, scale: 1.16 });
  for (const s of sides) put(s < 0 ? 'lion' : 'lion_broken', s * 2.05, FRONT2 + 0.75, { y: up + 0.01, yaw: 180 });

  // --- fires, so that its face can be read against the low sun
  for (const s of sides) { F.put('camp_king/brazier_b', s * 6.2, -2.4, { y: TOP, yaw: 30 * s }); F.put('camp_king/brazier_b', s * 3.1, 6.7, { y: TOP, yaw: 80 * s }); for (const x of [2.95, 8.0]) F.put('camp_king/brazier_b', s * x, FRONT + 0.32, { y: HIGH, yaw: x * 40, scale: 0.85 }); }

  // --- what grows over it, and what has come down
  put('strangler', -9.6, FRONT, { yaw: 180 }); put('strangler', HALF, 21.5, { yaw: 90, scale: 0.9 });
  put('fallen_crown', 11.2, 2.6, { onGround: true, yaw: 25, y: -0.1 }); put('giant_stones', -11.6, 3.4, { onGround: true, yaw: 70, y: -0.12, scale: 1.1 });
  put('giant_stones', 8.9, 6.3, { onGround: true, yaw: 200, y: -0.15, scale: 0.75 });
  put('dancer_a', -6.0, 6.2, { y: TOP, yaw: 180 }); put('dancer_b', 6.0, 6.2, { y: TOP, yaw: 180 });
  put('dancer_b', -17.2, -2.0, { onGround: true, yaw: 160, tilt: [-6, 3] }); put('dancer_a', 16.6, -9.5, { onGround: true, yaw: 205, tilt: [5, -4] });
}
