// Movement tuning (defaults for every character; archetypes override per field). Values and sources:
// reports/Fortnite movement camera and controls.md (measured / Lyra; estimates marked). m/s, degrees, seconds.
export const TUNING = {
  walk: 1.6,                     // slow walk (light stick tilt / walk modifier)
  run: 5.5,                      // default movement speed (forward), measured ~5.48
  sprint: 6.5,                   // forward sprint, measured ~6.47
  sideMul: 0.9, backMul: 0.75,   // multipliers for pure sideways / backwards input (estimates)
  sprintCone: 50,                // sprint only applies within this angle of forward
  crouchMul: 0.55, aimMul: 0.6, attackMul: 0.85,
  sprintMode: 'toggle',          // 'toggle' (Shift latches, Fortnite default) | 'hold' | 'auto' (sprint unless Shift held)
  // stamina bar (Fortnite's tactical-sprint energy; Epic publishes no numbers: estimates from the research notes)
  stamina: { duration: 4.5, regenDelay: 1.0, refill: 2.5, minStart: 0.2, stopGrace: 0.25 },
  crouchMode: 'toggle',          // 'hold' | 'toggle'
  jumpHeight: 1.1,               // m
  faceRate: 20,
  strikeFaceRate: 30,            // 1/s: snapping to a strike's aim yaw                  // 1/s: how hard the body tracks the aim yaw while moving / aiming
  turnInPlace: 90,               // idle: feet stay planted until the aim is this far off (Lyra ~90; 50 aiming)
  turnInPlaceRate: 8,            // fallback turn speed (1/s) when the character has no turn clips
  turn: { rate: 1.5, minScale: 0.6, maxScale: 2.0 },   // turn clips: playback rate, warp range of their 90 deg
  hit: { recover: 0.85, flinchUpper: 0.8 },           // knockback returns control at this phase; flinch weight
  jumpBuffer: 0.15,
  jumpLead: 0.03,                // s from press to take-off (Fortnite jumps are effectively instant)
  capsule: { radius: 0.28, height: 1.70, crouchHeight: 1.15 },
  anim: { walk: 1.5, run: 5.5 }, // speeds at which the walk / run clips are fully weighted
  // jumping out of a slide (or within `window` s of one ending: off a ledge, coyote time) goes higher and faster
  slideJump: { window: 0.3, height: 1.3, boost: 1.5, maxSpeed: 11 },
  slide: { minSpeed: 4.0, sprintGrace: 0.25, flatDecel: 1.2, slopeAccel: 0.6, endSpeed: 2.2, maxTime: 2.5, steerRate: 1.5, traction: 0.08 },
  mantle: { min: 0.5, max: 2.2, reach: 0.55, vaultMax: 1.1, vaultDepth: 0.9, reachPerSpeed: 0.12 },   // vaultDepth: probe past the ledge for far ground; reach grows with speed (s)
  attack: {
    standStill: 0.4,             // below this speed an attack takes the legs (and its lunge)
    chainAfterHit: 0.1,          // default recover: a queued / held follow-up starts this long after the hit (s)
    comboReset: 0.45,            // the combo restarts if the next press comes later than this after a strike ends (s)
    pivot: 1.0, maxPitch: 55,    // strike aim: spine pitch pivot (m: mean height of the spine joints) and limit (deg)
    unarmed: { reach: 0.8, arc: 70, damage: 20, knockback: false, combo: ['attack', 'attack2'], tolerance: 0.25, recover: 0.08,
      impact: { mass: 2.5, speed: 7, blunt: 0.6 } },
  },
};

export function tuningFor(overrides = {}) {
  const out = structuredClone(TUNING);
  for (const [k, v] of Object.entries(overrides)) out[k] = v && typeof v === 'object' && !Array.isArray(v) ? { ...out[k], ...v } : v;
  return out;
}

// Dragging and carrying (systems/DragSystem.js, carry.js). Alone you drag: one end up, the other trails. As soon as somebody has the other end the
// stone is carried: it hangs between the hands and turns and tilts with the people under it.
export const CARRY = {
  person: 460,                             // kg one pair of hands can move
  solo: { most: 0.9, less: 0.7, least: 0.28 },       // share of the running speed: most - less * sqrt(kg / person)
  help: [1, 1.35, 1.62, 1.84, 2.0], cap: 0.95,        // times that, with so many helpers' hands on it; never faster than this share of the run
  hands: 0.76, off: 0.5, side: 0.44,       // m: height of the hands; from the end / the side of the stone to the middle of who holds it
  lift: 1.5, turn: 1.7, spin: 2.6,         // 1/s to get it up; rad/s it is swung round by (far ends no faster than `swing` m/s); rad/s at most
  swing: 2.9, over: 0.55,                  // m: how much higher it is heaved when it is caught on something
  start: 0.42, room: 0.52, spread: 0.95,   // m along a side: first place from the end, the least and the most between two people
  lower: 0.95,                             // m/s when it is set down
};
// Whoever comes along (systems/CompanionSystem.js, companions/*.js). m, s
export const COMPANION = {
  // each has a place of its own: so far back along the way the player came, so far to the side of it
  places: [{ back: 3.4, side: 1.9 }, { back: 4.4, side: -2.2 }, { back: 6.0, side: 0.7 }, { back: 6.8, side: -1.1 }],
  slack: 1.7, room: 1.15, way: 2.1,        // how far from it they let themselves be before they move; between two of them; how near the player walks up before they make way
  run: 3.2, sprint: 9, lost: 32, late: 7, wedged: 2.5,  // run / sprint when it is that far; turn up behind the player when that far, or `late` s out of touch
  fight: { near: 13, memory: 4, calm: 3.2, cover: 15, keep: 5, glance: [2.4, 5], look: 1.1, again: 4 },
  heavy: 45,                               // kg: what they lend a hand with
};
