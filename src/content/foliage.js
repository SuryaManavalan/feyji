// How much each leafy scenery model hides (world/foliage.js): opacity = share of a line of sight across its middle
// that it blocks; from / to = the leafy height band as fractions of the model's height (a palm's leaves, not its
// trunk); shrink = how much of its bounds is solid leaf (bounds reach the sparse tips). Models not listed hide
// nothing (solid scenery hides by its colliders instead). Content: tune here, no code.
export const FOLIAGE = {
  'plants/bush': { opacity: 0.95 },
  'plants/bush_fine': { opacity: 0.85 },
  'plants/fan_bush': { opacity: 0.8 },
  'plants/fern_big': { opacity: 0.85 },
  'plants/fern': { opacity: 0.6 },
  'plants/nest_fern': { opacity: 0.55 },
  'plants/taro_giant': { opacity: 0.85 },
  'plants/taro': { opacity: 0.55 },
  'plants/heliconia': { opacity: 0.75 },
  'plants/reeds': { opacity: 0.7, shrink: 0.9 },
  'plants/grass': { opacity: 0.4 },
  'trees/bamboo': { opacity: 0.9, to: 0.45, shrink: 0.6 },
  'trees/banana': { opacity: 0.6, from: 0.3 },
  'trees/fan_palm': { opacity: 0.55, from: 0.25 },
  'trees/palm_young': { opacity: 0.7 },
  'trees/sapling': { opacity: 0.4, from: 0.2 },
};
