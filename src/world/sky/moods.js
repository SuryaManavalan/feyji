// The light and the air of every island (data): {light, look, dawn}, laid over the defaults of world/island.js (LIGHT) and world/atmosphere.js (LOOK: what
// each value means). A level takes its own with ...MOODS.<id>.
//   light  sky: [from above, from below, strength], sun: [colour, strength], rim: [colour, strength] (a fill without shadows), rimFrom: toward it, from: toward the light (it throws the shadows)
//   look   what is seen of the sky, the sea and the air
//   dawn   {light, look}: what they change to when the sun comes up (render/FireView.js calls the service 'daylight')
const INLAND = [-0.875, 0.485];                                     // from the landing toward the middle of the island
const ahead = (up, right = 0) => [INLAND[0] - 0.485 * right, up, INLAND[1] - 0.875 * right];      // a direction seen by someone who comes ashore

export const MOODS = {
  // a green wet morning after rain: mint and pale gold, mist on the water, a rainbow over the sea
  island: {
    light: { sky: ['#e6f0d0', '#4a5532', 1.3], sun: ['#ffe0a6', 3.3], rim: ['#a8e0e6', 1.1], from: [-25, 30, -21] },
    look: {
      zenith: '#126a9c', horizon: '#b4d8a6', haze: '#9cc494', sunColor: '#ffdf90', fog: [30, 165], hazeSun: 0.6, hazeLow: 12,
      disc: { at: [-0.7, 0.36, -0.59], halo: 0.22, glow: [0.16, 0.4], rays: 0.24, bow: 0.8 },
      clouds: { cover: 0.52, soft: 0.16, lit: '#fff8dc', shade: '#6a98a0', bank: 0.20, mid: 0.07, speed: 0.008 },
      far: [{ kind: 'hills', height: 0.075, haze: 0.30, color: '#2f6a58', seed: 3 }, { kind: 'karst', height: 0.15, haze: 0.52, color: '#3d7a74', seed: 12 }, { kind: 'volcano', height: 0.20, haze: 0.76, color: '#4f8f98', seed: 5 }],
      mist: { color: '#bcd8b0', top: -0.7, density: 0.024, soft: 0.8, clear: 8, banks: [{ where: 'water', count: 22, size: [13, 1.7], opacity: 0.42 }, { where: 'offing', count: 16, size: [46, 6], opacity: 0.5 }] },
      weather: { shade: 0.24, caustics: 0.9, wet: 0.35 }, people: { rim: '#fff0c4', k: 0.10 },
      grade: { shadows: '#7a8682', lights: '#fffff4', sat: 1.10, contrast: 1.08 },
      air: [{ kind: 'mote', count: 200, size: 0.05, colors: ['#fff6c8', '#d8ffb0'], opacity: 0.5 }, { kind: 'leaf', count: 64, box: 26, size: 0.15, colors: ['#7fa63a', '#b7b84a', '#5b8a34'], opacity: 1 }],
      shafts: { count: 44, opacity: 0.95, length: 16, width: 1.3 },
      sea: { deep: '#0b6472', shallow: '#4fd6ac', foam: '#f8fff0', glitter: 3.0 },
    },
  },
  // the burning gorge: late gold sun, dust in the light, haze lying in the gorge, scarlet petals
  second: {
    light: { sky: ['#ffcf96', '#6a4630', 1.3], sun: ['#ffa552', 3.2], rim: ['#6fb8d8', 1.2], from: [-32, 20, -13] },
    look: {
      zenith: '#1f5c94', horizon: '#ec9a40', haze: '#d08444', sunColor: '#ffa844', fog: [24, 135], hazeSun: 0.8, hazeLow: 7,
      disc: { at: [-0.92, 0.20, -0.37], size: 0.040, bright: 3.0, halo: 0.30, glow: [0.26, 0.45], rays: 0.40 },
      clouds: { cover: 0.58, soft: 0.15, lit: '#ffc478', shade: '#8a4a50', bank: 0.13, mid: 0.05, scale: 0.42 },
      far: [{ kind: 'karst', height: 0.17, haze: 0.22, color: '#8a4226', seed: 21 }, { kind: 'karst', height: 0.23, haze: 0.50, color: '#a65a34', seed: 34 }, { kind: 'karst', height: 0.27, haze: 0.74, color: '#b87850', seed: 8 }],
      mist: { color: '#f6c684', top: -0.3, density: 0.055, soft: 0.9, clear: 7, banks: [{ where: 'hollow', count: 26, size: [10, 2.6], opacity: 0.36 }, { where: 'offing', count: 10, size: [50, 5], opacity: 0.4 }] },
      weather: { shade: 0.16, caustics: 0.9 }, people: { rim: '#ffe6b0', k: 0.18, clear: 0.45 },
      grade: { shadows: '#7e7a8a', lights: '#fff6e2', sat: 1.12, contrast: 1.10, vignette: 0.24 },
      air: [{ kind: 'mote', count: 260, size: 0.045, colors: ['#ffd890', '#ffb860'], opacity: 0.7 }, { kind: 'petal', count: 80, box: 30, size: 0.12, colors: ['#d8301c', '#f0562a', '#b01c1c'], opacity: 1, wind: [0.7, 0.3] }, { kind: 'leaf', count: 30, box: 30, size: 0.12, colors: ['#e0a83a', '#c47a2a'], opacity: 1 }],
      shafts: { count: 40, opacity: 1.1, length: 15, width: 0.9 },
      sea: { deep: '#0c6a80', shallow: '#38d8c2', foam: '#fff0d4', glitter: 4.0, path: 0.5 },
    },
  },
  // the dark island: stars, one cold moon, spirit light in the sky; pale mist on the ground, so that whoever stands in it is seen
  night: {
    light: { sky: ['#6f9cba', '#16262c', 0.72], sun: ['#9fcbe6', 1.05], rim: ['#58e0d0', 1.9], rimFrom: [26, 12, -12], from: [-20, 30, 16] },
    look: {
      zenith: '#02040c', horizon: '#0b2630', haze: '#0e2b34', sunColor: '#a8d8e8', fog: [14, 88], hazeSun: 0.35, hazeLow: 8,
      disc: { at: ahead(0.62, -0.35), size: 0.050, bright: 1.7, halo: 0.26, glow: [0.05, 0.20], moon: 1 },
      farLit: 0.02, stars: 1.0, aurora: { k: 0.95, low: '#1cf0b8', high: '#5a48e0', turn: -61 },
      clouds: { cover: 0.66, soft: 0.22, lit: '#2c5462', shade: '#070e18', bank: 0.05, scale: 0.4, speed: 0.004 },
      far: [{ kind: 'shards', height: 0.12, haze: 0.12, color: '#020508', seed: 4 }, { kind: 'volcano', height: 0.22, haze: 0.45, color: '#04090e', seed: 9 }],
      mist: { color: '#1c4c56', top: 0.3, density: 0.030, soft: 1.4, clear: 7, banks: [{ where: 'water', count: 22, size: [14, 2.0], opacity: 0.30 }, { where: 'hollow', count: 14, size: [11, 1.8], opacity: 0.28 }] },
      weather: { shade: 0, caustics: 1.2 }, people: { rim: '#c8f2ff', k: 0.24, clear: 0.6 },
      grade: { shadows: '#7c8488', lights: '#f6ffff', sat: 1.08, contrast: 1.0, vignette: 0.28 },
      air: [{ kind: 'firefly', count: 110, size: 0.15, colors: ['#35ffd0', '#7dffe8'], opacity: 0.55, day: 'never' }, { kind: 'ash', count: 90, box: 24, size: 0.055, colors: ['#8a979c', '#c8d0d0'], opacity: 0.55 }, { kind: 'mote', count: 160, size: 0.05, colors: ['#ffe2b0'], opacity: 0.6, day: 'only' }],
      shafts: { count: 30, opacity: 0.65, length: 13, width: 0.9, color: '#ffc890', day: 'only' },
      sea: { deep: '#031420', shallow: '#0f6a70', foam: '#8fd0d0', glitter: 2.4, path: 0.35 },
    },
    dawn: {
      light: { sky: ['#ffd9b8', '#4a4636', 1.25], sun: ['#ffbe86', 4.2], rim: ['#a9d4ff', 1.0], from: [26, 17, -10] },      // low over the sea, straight into the stone face behind the shrine
      look: {
        zenith: '#3f7cb0', horizon: '#f2a678', haze: '#d79a84', sunColor: '#ffb068', fog: [28, 150], hazeSun: 0.65, hazeLow: 9,
        disc: { at: [26, 5.5, -10], size: 0.055, bright: 2.8, halo: 0.25, glow: [0.22, 0.35], rays: 0.45, moon: 0 },
        farLit: 0.16, stars: 0, aurora: { k: 0, turn: -61 }, clouds: { cover: 0.56, lit: '#ffd0a4', shade: '#8a6a88', bank: 0.10 },
        far: [{ kind: 'shards', height: 0.12, haze: 0.35, color: '#4a3a48' }, { kind: 'volcano', height: 0.22, haze: 0.62, color: '#6a5470' }],
        mist: { color: '#e8b498', density: 0.018 }, weather: { shade: 0.12, caustics: 0.8 }, people: { rim: '#ffe0b8', k: 0.10, clear: 0.35 },
        grade: { shadows: '#807c86', lights: '#fff8ec', sat: 1.08, contrast: 1.06, vignette: 0.18 }, sea: { deep: '#1a5870', shallow: '#4cc4b4', foam: '#fff2e0', glitter: 3.6, path: 0.5 },
      },
    },
  },
  // the drowned island: silver rain, banks of mist on still water, the sun a pearl behind the cloud
  third: {
    light: { sky: ['#d3e2e2', '#4c5a54', 1.65], sun: ['#e6eee6', 1.9], rim: ['#9fd0d0', 1.0], from: [-14, 36, -18] },
    look: {
      zenith: '#3c5a66', horizon: '#a8bcb4', haze: '#90a8a4', sunColor: '#f0ead2', fog: [18, 112], hazeSun: 0.4, hazeLow: 7,
      disc: { at: ahead(0.40, 0.2), size: 0.036, bright: 1.25, halo: 0.35, glow: [0.16, 0.35] },
      clouds: { cover: 0.36, soft: 0.30, lit: '#ccd8d2', shade: '#4c646c', bank: 0.24, mid: 0.10, scale: 0.42, speed: 0.012, thick: 0.75 },
      far: [{ kind: 'hills', height: 0.06, haze: 0.42, color: '#3a5c5a', seed: 8 }, { kind: 'karst', height: 0.19, haze: 0.64, color: '#527472', seed: 45 }, { kind: 'karst', height: 0.25, haze: 0.84, color: '#6f8e8e', seed: 17 }],
      mist: { color: '#a8c0b8', top: -0.7, density: 0.040, soft: 0.8, clear: 8, banks: [{ where: 'water', count: 40, size: [15, 2.0], opacity: 0.46 }, { where: 'offing', count: 18, size: [50, 8], opacity: 0.55 }] },
      weather: { caustics: 0.25, wet: 1, rain: { count: 1500, width: 0.0065, length: 0.7, opacity: 0.55, color: '#f2fbf8' } }, people: { rim: '#f0fff8', k: 0.12, clear: 0.5 },
      grade: { shadows: '#7a8688', lights: '#fffcf8', sat: 1.02, contrast: 1.10, vignette: 0.24 },
      air: [{ kind: 'mote', count: 90, size: 0.05, colors: ['#eef8f4'], opacity: 0.35 }],
      sea: { deep: '#2a6468', shallow: '#64b8a0', foam: '#e4f2ea', glitter: 1.2, swell: 0.10, path: 0.3, mirror: 0.85, ripple: 0.20 },
    },
  },
  // the island of the king: dusk, an enormous sun going down behind the great temple, embers in the air
  king: {
    light: { sky: ['#cdb0d8', '#6a4656', 1.65], sun: ['#ffa468', 3.1], rim: ['#d9bfe6', 2.6], rimFrom: [24, 13, -16], from: [-31, 17, 15] },
    look: {
      zenith: '#1a1250', horizon: '#b8403c', haze: '#7c3a62', sunColor: '#ff7a2c', fog: [26, 145], hazeSun: 0.75, hazeLow: 13,
      disc: { at: ahead(0.17, 0.02), size: 0.135, bright: 2.6, halo: 0.28, glow: [0.20, 0.16], rays: 0.40 },
      clouds: { cover: 0.54, soft: 0.16, lit: '#f07a58', shade: '#3a2054', bank: 0.10, mid: 0.045, scale: 0.36, speed: 0.004 },
      far: [{ kind: 'hills', height: 0.055, haze: 0.15, color: '#2c1840', seed: 6 }, { kind: 'volcano', height: 0.15, haze: 0.35, color: '#38183f', seed: 26 }, { kind: 'karst', height: 0.13, haze: 0.55, color: '#54264e', seed: 52 }],
      mist: { color: '#94486c', top: -0.6, density: 0.040, soft: 0.9, clear: 8, banks: [{ where: 'water', count: 26, size: [13, 1.9], opacity: 0.34 }, { where: 'offing', count: 10, size: [52, 5], opacity: 0.4 }] },
      weather: { shade: 0.14, caustics: 0.5 }, people: { rim: '#ffb070', k: 0.18, clear: 0.5 },
      grade: { shadows: '#807888', lights: '#fff4ea', sat: 0.98, contrast: 1.05, vignette: 0.28 },
      air: [{ kind: 'ember', count: 110, size: 0.10, colors: ['#ff7a28', '#ffb040'], opacity: 0.6 }, { kind: 'leaf', count: 46, box: 30, size: 0.12, colors: ['#e8b040', '#c8782c', '#f0d070'], opacity: 1 }, { kind: 'mote', count: 140, size: 0.045, colors: ['#ffc8a0', '#c8a0ff'], opacity: 0.5 }],
      shafts: { count: 30, opacity: 0.60, length: 15, width: 1.0 },
      sea: { deep: '#2c1f52', shallow: '#a05878', foam: '#ffd8c0', glitter: 3.8, swell: 0.18, path: 0.7 },
    },
  },
};
