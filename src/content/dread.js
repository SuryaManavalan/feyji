// The creeping dread (data; gameplay/systems/DreadSystem.js runs it): the spirit at the back of the player's mind. One hidden
// value 0..1 that swells now and then and lets go again, like a trip nobody asked for: the world folds into patterns, and at the height of it something
// is seen. The game never mentions it; views read it (sound: audio/, picture: render/dread/). Tone: docs/lore/themes/cosmic-horror.md.
export const DREAD = {
  // where it rests: grows with the killing, stays high from the last kill until the site is finished, then gone
  floor: { kills: 0.2, build: 0.62, ease: 0.12 },                              // ease: change per s
  // one swell: seconds to creep in, stay and let go; how far above the floor
  swell: { rise: [4, 8], hold: [5, 10], fall: [10, 18], peak: [0.62, 0.8], cap: 0.9 },
  test: { rise: 2.5, hold: 17, fall: 7, peak: 0.9 },                             // the debug key's: quick, strong, and a fight doesn't end it
  wait: { first: [50, 80], next: [45, 85], gap: 40 },                          // s of quiet before one may come; gap: never sooner, whatever happens
  nothing: 0.2,                                                            // the chance that the moment passes and nothing comes
  afterKill: { chance: 0.4, in: [6, 14] },                                      // the quiet after a kill may bring it early
  // how far in the player is: from the first kill to the last; scales the patterns and the visions
  depth: { from: 0.4, to: 1 },
  // a vision covers the screen, so it is rare: at least `gap` s between two, only while nothing has to be found, fought or carried (DreadSystem.clear), and
  // gone within `out` s when that changes. The patterns on the surfaces come as often as ever. edge: how much of the dark rim is left meanwhile
  cover: { gap: 330, out: 0.5, edge: 0.35 },
  // visions, at the height of a swell: how many by depth, seconds each (never faster: photosensitive players), s between, how strong
  vision: { count: [1, 1], rise: 0.4, hold: [0.6, 1.6], fall: 1.3, gap: [1.4, 3], power: [0.8, 1] },
  // from the last kill until the site is finished the swells keep coming (patterns only: the stone has to be dragged)
  build: { wait: [2, 5], gap: 12, step: 0.12, hold: [15, 22], count: 0 },
  // every kill: the patterns well up at once, in the fight or not, and drain away; from the first kill to the last they come
  // stronger and stay longer
  kill: { rise: 0.6, hold: [1, 9], fall: [4, 13], power: [0.45, 0.72] },
  // and now and then the whole thing is seen: chance per kill (and `cover` has to allow it), always at the last. It waits
  // (up to `patience` s) until nobody is attacking, so it never blinds the player in a fight
  flash: { chance: 0.25, after: 0.8, patience: 12, hold: 0.8, power: 1 },
  // things that make it come sooner while the player is close
  places: { models: /^(cannibal_camp\/|camp_second\/(cage|post)|camp_night\/(listener|chimes|lamp_heap)|camp_third\/(post|rib_arch|whale)|camp_king\/(throne|trophy|feast))/, range: 8, haste: 2.5 },
  fight: { calm: 7, range: 14, fall: 2.5 },                                    // s after blows before it may start; an attacker this near; a fight ends a swell in this many s
  // the extra step behind a player who has just stopped: at most once a swell
  step: { from: 0.4, walked: 1.4, after: [0.32, 0.5], behind: 1.7, gain: 0.8, speed: 2 },
};
// What each later island changes (the first is above): it comes sooner, reaches further, and each has something the last had not.
//   lean     0..1: at the height of a swell the forest stretches and bends toward the player (render/dread/morph.js), never what is close by
//   hall     0..1: visions open into the hall itself for a moment: the place the finale goes to, seen early
//   hunger   the player has killed what he shouldn't: floor and swells while the crystal is dragged
const ISLANDS = {
  second: { floor: { kills: 0.24 }, wait: { first: [40, 65], next: [38, 70] }, lean: 0.55 },
  night: { floor: { kills: 0.25 }, wait: { first: [36, 60], next: [36, 64] }, lean: 0.65, hall: 0.3 },
  third: { floor: { kills: 0.27 }, wait: { first: [32, 55], next: [32, 60] }, swell: { peak: [0.66, 0.84] }, lean: 0.8, hall: 0.55 },
  king: { floor: { kills: 0.3, build: 0.7 }, wait: { first: [20, 35], next: [26, 48], gap: 30 }, swell: { peak: [0.7, 0.88], cap: 0.94 }, kill: { power: [0.55, 0.8] }, build: { wait: [1, 3], gap: 8 }, lean: 1, hall: 0.8 },
};
export function dreadFor(island) {
  const D = { ...DREAD, lean: 0, hall: 0 }; for (const [k, v] of Object.entries(ISLANDS[island] ?? {})) D[k] = typeof v === 'object' ? { ...DREAD[k], ...v } : v; return D;
}
// how much of it is felt: nothing at the resting level of the hunt, all of it near the top
export const felt = (v) => { const t = Math.min(1, Math.max(0, (v - 0.22) / 0.5)); return t * t * (3 - 2 * t); };
