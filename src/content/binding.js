// The binding (data): what happens when the last piece of the shrine goes in. The entity comes at its full height: the island itself is drawn up into
// its endless hall. The stone doesn't change: it is the one thing in there that stays what it is, a lamp in a storm. The hall closes round it, it
// kindles (form), and answers: three blows (a tihai: the phrase that ends a piece is played three times), each drawing one of the three lines of
// ash on it (MARKS), wind the thing down under its foot. A pillar of light without top or end, a wave that gives the island back, and then nothing
// but the stone, those who brought it on their knees, and flowers coming down. Clock:
// gameplay/systems/BindingSystem.js; seen: render/dread/; heard: fx/binding (tools/audio/dread.py, same times); shots: cutscenes.js `binding`.
// Times in s from the moment the stone touches its seat.
const H = 15;                                      // when it is driven out: what comes before is the island turning into the hall
const later = (K) => K.map(([t, v]) => [t + H, v]);
export const BINDING = {
  lead: 1.75,                                     // the stone is lifted and lowered before it (BuildSystem TIME)
  blows: [H, H + 2.4, H + 5.2],
  turn: H + 6.3,                                  // it is in the stone: the wave runs
  end: H + 19, sound: 'binding', out: 1.5,             // out: s before the end by which the shapes are all back
  scene: 'binding', shake: [0.5, 0.65, 0.9],
  ring: 24,                                       // m/s, the ring each blow sends out
  // tracks: [time, value], straight lines between unless eased
  morph: [[0, 0], [1.5, 0.08], [4.5, 0.42], [8, 1]],                               // every mesh drawn onto the hall's surface (render/dread/morph.js); the wave undoes it
  hall: [[4, 0], [7.6, 0.45], [9.6, 1], ...later([[14.4, 1], [14.5, 0]])],                    // its skin climbs them, then it is everywhere; off once the wave is past all of it
  form: [[11.6, 0], [H - 0.3, 1]],                                              // the stone kindles; until then it only stands there
  home: [[4, 4.3], [7, 4], [10.6, 1.9], [11.6, 1.7], [H - 0.3, 3.0], [H + 0.3, 4.6]],   // m round the stone where the ground stays ground: the hall closes in on it, and is pushed off
  leave: later([[2.5, 0], [3.3, 1], [5.4, 1], [6.3, 0]]),                       // what had got into the hero is drawn out of them, into the ground under the stone
  pillar: later([[5.9, 0], [6.7, 1], [9, 0.35], [15, 0]]),                      // the light has no top and no end: wide, and down through the floor too
  part: [[-1.75, 0], [-0.4, 1], ...later([[18.7, 1], [19, 0.6]])],               // whatever stands between the eye and the stone gives way (render/dread/morph.js)
  gather: -0.35, kneel: H + 9.5, flowers: H + 9.3,                              // unseen, behind the entity: everybody to their place; later they kneel; flowers fall
  clear: later([[0, 0], [0.5, 4.2], [0.9, 5], [2.4, 3.4], [2.9, 11], [3.3, 12.5], [5.2, 6], [6.3, 10], [8, 22], [9.2, 32], [10, 42], [12.5, 80], [14, 180], [15.4, 480]]),     // m from the stone that are real again
  size: [[-1.75, 1.15], [2, 1], ...later([[3.95, 1], [4.05, 0.7], [5.2, 0.84], [5.6, 0.5], [6.3, 0]])],        // of the entity against the screen
  seen: [[-1.75, 0], [-0.6, 0.45], [0, 0.45], [1.2, 0], ...later([[3.6, 0], [4.4, 1], [6.1, 1], [6.35, 0]])],    // flat only for a breath: then the place itself is it
  light: [[-1.75, 0], [0, 0.12], [1.5, 0.04], [7, 0.10], [11.6, 0.10], ...later([[-0.4, 0.3], [0, 0.2], [0.25, 0.45], [1.4, 0.15], [2.4, 0.15], [2.65, 0.5], [3.8, 0.12], [5.2, 0.15], [6.2, 0.45], [6.8, 1], [8, 0.5], [12.5, 0.3], [16, 0.16], [19.6, 0.05]])],
  warm: later([[6.3, 0], [9, 1], [15, 0.8], [19.6, 0.3]]),
  lift: later([[3.4, 0], [5.2, -0.5], [6.3, -1.0]]),                            // m above the stone's middle at which the entity hangs: it goes down under its foot
  sink: 1,                                                                   // it is flattened into a whirl on the floor as it goes
  glow: [[0, 0.12]],                                                         // of the crystal, if that is the stone
};
// The last one (the king's island, the crystal): the same three blows, but it isn't driven under the stone. The crystal lights, the entity is drawn up out
// of the island into the sky, comes apart there and is gone from the world (event spirit.gone); the light stays.
export const LAST = {
  ...BINDING, end: H + 26.05, gone: H + 17, sound: 'binding_last', sink: 0, kneel: H + 20.5, flowers: H + 21,
  home: BINDING.home.map(([t, v]) => [t, v * 1.7]), pillar: later([[5.9, 0], [6.7, 1], [10, 0.5], [17, 0.35], [24, 0]]),
  part: [[-1.75, 0], [-0.4, 1], ...later([[25.8, 1], [26.1, 0.6]])],
  size: [[-1.75, 1.15], [2, 1], ...later([[3.95, 1], [4.05, 0.7], [5.2, 0.9], [6.3, 1], [9, 0.9], [13, 0.5], [17, 0.12]])],
  seen: [[-1.75, 0], [-0.6, 0.45], [0, 0.45], [1.2, 0], ...later([[3.6, 0], [4.4, 1], [6.3, 1], [12, 0.8], [17, 0]])],
  lift: later([[5.2, 0], [6.3, 4], [9, 26], [13, 48], [17, 74]]),
  light: [[-1.75, 0], [0, 0.12], [1.5, 0.04], [7, 0.10], [11.6, 0.10], ...later([[-0.4, 0.3], [0, 0.25], [0.25, 0.5], [1.4, 0.2], [2.4, 0.2], [2.65, 0.6], [3.8, 0.2], [5.2, 0.25], [6.2, 0.6], [6.8, 1], [10, 0.7], [17, 0.6], [24, 0.25], [27, 0.05]])],
  warm: later([[6.3, 0], [9, 1], [24, 0.8], [27, 0]]),
  glow: [[0, 0.12], [11.6, 0.15], ...later([[-0.4, 0.4], [0, 0.55], [2.4, 0.6], [5.2, 0.7], [6.6, 1], [17, 1], [26, 0.55]])],
};
export const bindingFor = (island) => (island === 'king' ? LAST : BINDING);
const EASED = new Set(['lift', 'glow', 'morph', 'hall', 'form', 'size', 'seen', 'light', 'warm', 'home', 'leave', 'pillar', 'part']);
// a track's value at time t
export function at(track, t, B = BINDING) {
  const K = B[track]; if (t <= K[0][0]) return K[0][1];
  for (let i = 1; i < K.length; i++) if (t < K[i][0]) { let u = (t - K[i - 1][0]) / (K[i][0] - K[i - 1][0]); if (EASED.has(track)) u = u * u * (3 - 2 * u); return K[i - 1][1] + (K[i][1] - K[i - 1][1]) * u; }
  return K.at(-1)[1];
}

// Everybody's place, in the site's own frame, m from the stone's foot (-z: the way you come): the hero, then whoever helped. Nobody before the stone.
export const PLACES = { shrine: [[1.55, -0.8], [-1.6, -0.65], [2.1, 0.5], [-2.15, 0.6]], broken: [[1.55, -0.8], [-1.6, -0.65], [2.1, 0.5], [-2.15, 0.6]], crystal: [[2.75, -1.1], [-2.85, -1.0], [3.3, 0.5], [-3.4, 0.6]] };
// The three lines of ash (heights as a share of the stone's own, half their width in m, how far round in degrees), and the breaks of a stone that lay in
// pieces: gold runs round them, one with each blow (render/ShrineView.js).
export const MARKS = { shrine: { lines: [0.68, 0.75, 0.82], half: 0.021, round: 62 }, broken: { lines: [0.74, 0.80, 0.86], half: 0.019, round: 62 }, crystal: { lines: [0.800, 0.838, 0.876], half: 0.034, round: 60, color: '#d9621a' } };
export const SHAPE = { shrine: [0.24, 1.12, 1.15, 0.44], broken: [0.24, 1.12, 1.15, 0.44], crystal: [0.62, 2.45, 2.5, 0.968] };          // m: the stone's radius and height, its seat's radius, how far the seat goes down from the stone's foot

// Its camera is one unbroken move: from the player's own view close by the stone, back down the aisle while the place is drawn up, in again as it
// kindles, low before it for the blows, up over the trees as the wave runs out, and down to it again, close, to stay. No cuts: the place must stay the
// same place. In the site's own frame: from the stone's foot, -z the way you come to it (place() puts it in the world).
// keys: [t, at, look, fov]; a smooth curve through them, handed to the cutscene as many short straight pieces
const KEYS = [
  [-1.75, [0.9, 1.01, -4.7], [0, 0.61, 0], 46], [1.5, [0.5, 1.05, -4.9], [0, 0.61, 0], 46], [4.5, [0.15, 1.9, -8.6], [0, 1.0, 0], 54],
  [8, [0, 3.0, -14], [0, 1.8, 0], 62], [10.6, [0, 3.2, -15], [0, 1.6, 0], 62], [13, [0.35, 1.7, -8], [0, 0.85, 0], 52],
  [15, [0.5, 0.95, -4.1], [0, 0.6, 0], 43], [17.4, [-0.4, 0.85, -3.7], [0, 0.6, 0], 42], [20.2, [-0.15, 0.5, -4.5], [0, 0.72, 0], 50],
  [21.3, [0, 0.75, -5.6], [0, 0.95, 0], 54], [23.6, [0, 4.8, -18], [0, 2.0, 0], 62], [26.2, [-2, 19, -36], [0, 2.5, -3], 58],
  [27.8, [-2.2, 21, -36], [0, 1.6, -3], 55], [31.2, [0.5, 1.2, -4.6], [0, 0.55, 0], 46], [33.9, [0.25, 0.85, -3.5], [0, 0.55, 0], 41],
];
// the last: the stone is twice as tall and stands on a high seat. It follows the entity up into the sky, and comes down to the lit crystal
const UP = [
  [-1.75, [1.3, 1.5, -7.2], [0, 1.0, 0], 48], [1.5, [0.8, 1.5, -7.4], [0, 1.0, 0], 48], [4.5, [0.2, 2.4, -11.5], [0, 1.6, 0], 55],
  [8, [0, 3.8, -17.5], [0, 2.4, 0], 62], [10.6, [0, 4.0, -18.5], [0, 2.2, 0], 62], [13, [0.4, 2.3, -11], [0, 1.4, 0], 54],
  [15, [0.6, 1.4, -6.6], [0, 1.05, 0], 46], [17.4, [-0.5, 1.2, -6.0], [0, 1.05, 0], 45], [20.2, [-0.15, 0.6, -6.8], [0, 1.4, 0], 54],
  [21.3, [0, 0.9, -8], [0, 2.2, 0], 58], [23.6, [0, 3.2, -20], [0, 8, 0], 64], [27, [-2, 10, -35], [0, 27, 0], 62], [31, [-3, 21, -45], [0, 44, 0], 64],
  [34, [-3, 28, -48], [0, 36, 4], 62], [36.6, [-2.6, 20, -36], [0, 4, -2], 56], [39.4, [0.6, 1.6, -8.8], [0, 0.85, 0], 48], [40.9, [0.4, 1.35, -7.9], [0, 0.8, 0], 46],
];
const flat = (k) => [...k[1], ...k[2], k[3]];
export function camera(t, B = BINDING) {
  const KEY = B === LAST ? UP : KEYS, slope = (i, j) => { const a = KEY[Math.max(0, i - 1)], b = KEY[Math.min(KEY.length - 1, i + 1)]; return i && i < KEY.length - 1 ? (flat(b)[j] - flat(a)[j]) / (b[0] - a[0]) : 0; };
  let i = 0; while (i < KEY.length - 2 && t > KEY[i + 1][0]) i++;
  const a = KEY[i], b = KEY[i + 1], d = b[0] - a[0], u = Math.min(1, Math.max(0, (t - a[0]) / d)), A = flat(a), Z = flat(b), v = A.map((x, j) =>
    x * (1 + 2 * u) * (1 - u) ** 2 + slope(i, j) * d * u * (1 - u) ** 2 + Z[j] * u * u * (3 - 2 * u) + slope(i + 1, j) * d * u * u * (u - 1));
  return { at: { level: v.slice(0, 3) }, look: { level: v.slice(3, 6) }, fov: v[6] };
}
const STEP = 0.15;
const turned = ([x, y, z], p, yaw) => { const c = Math.cos(yaw), s = Math.sin(yaw); return [p.x + x * c + z * s, p.y + y, p.z - x * s + z * c]; };
// the scene for a stone at p, its site turned by yaw (rad)
export function place(p, yaw = 0, B = BINDING) {
  const shots = [], last = (B === LAST ? UP : KEYS).at(-1)[0], put = (f) => ({ at: { level: turned(f.at.level, p, yaw) }, look: { level: turned(f.look.level, p, yaw) }, fov: f.fov });
  const cues = [[B.gather, { bind: 'gather' }], [B.kneel, { bind: 'kneel' }]];                                                       // gameplay/systems/BindingSystem.js
  for (let t = KEYS[0][0]; t < last - 1e-6; t += STEP) shots.push({ dur: STEP, from: put(camera(t, B)), to: put(camera(t + STEP, B)), ease: 'linear', cues: cues.filter(([c]) => c >= t && c < t + STEP).map(([, c]) => ({ t: 0, ...c })) });
  return { cast: [], into: 2.2, blend: 2, dark: false, shots };                       // into: s to ease out of the player's camera; dark: false: doesn't open from black
}
export const FACING = Math.PI;                                                   // the yaw of a yoni whose approach is -z (ruins/yoni stands turned round)
export const BINDING_SCENE = place({ x: 0, y: 0, z: 0 });
// what the hall is made of, island by island: how its colour runs with depth, the skin's eyes (white, iris), the entity's hour. The first is the one approved.
const rgb = (...c) => c;
export const HUES = {
  island: { deep: [rgb(0.095, 0.004, 0.012), rgb(0.30, 0.075, 0.008), rgb(0.075, 0.15, 0.025), rgb(0.17, 0.30, 0.29)], far: rgb(0.30, 0.46, 0.44) },
  second: { deep: [rgb(0.010, 0.050, 0.012), rgb(0.10, 0.16, 0.010), rgb(0.26, 0.15, 0.012), rgb(0.32, 0.20, 0.10)], far: rgb(0.52, 0.42, 0.22) },          // rot, moss, late sun
  night: { deep: [rgb(0.006, 0.008, 0.050), rgb(0.03, 0.03, 0.16), rgb(0.30, 0.13, 0.02), rgb(0.42, 0.27, 0.10)], far: rgb(0.60, 0.44, 0.22) },        // night, and a fire in it
  third: { deep: [rgb(0.006, 0.022, 0.070), rgb(0.012, 0.10, 0.15), rgb(0.13, 0.05, 0.17), rgb(0.26, 0.20, 0.32)], far: rgb(0.40, 0.38, 0.52) },            // drowned: ink, then a sick violet
  king: { deep: [rgb(0.030, 0.004, 0.050), rgb(0.20, 0.010, 0.035), rgb(0.36, 0.13, 0.012), rgb(0.42, 0.34, 0.18)], far: rgb(0.72, 0.60, 0.36) },         // all of it, and at the end gold
};
