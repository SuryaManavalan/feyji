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
  faceRate: 20,                  // 1/s: how hard the body tracks the aim yaw while moving / aiming
  turnInPlace: 90,               // idle: feet stay planted until the aim is this far off (Lyra ~90; 50 aiming)
  turnInPlaceRate: 8,            // fallback turn speed (1/s) when the character has no turn clips
  turn: { rate: 1.5, minScale: 0.6, maxScale: 2.0 },   // turn clips: playback rate, warp range of their 90 deg
  hit: { recover: 0.85, flinchUpper: 0.8 },           // knockback returns control at this phase; flinch weight
  jumpBuffer: 0.15,
  jumpLead: 0.03,                // s from press to take-off (Fortnite jumps are effectively instant)
  capsule: { radius: 0.28, height: 1.70, crouchHeight: 1.15 },
  anim: { walk: 1.5, run: 5.5 }, // speeds at which the walk / run clips are fully weighted
  slide: { minSpeed: 4.0, sprintGrace: 0.25, flatDecel: 1.2, slopeAccel: 0.6, endSpeed: 2.2, maxTime: 2.5, steerRate: 1.5, traction: 0.08 },
  mantle: { min: 0.5, max: 2.2, reach: 0.55, vaultMax: 1.1, vaultDepth: 0.9, reachPerSpeed: 0.12 },   // vaultDepth: probe past the ledge for far ground; reach grows with speed (s)
  attack: { chainAfter: 0.7, standStill: 0.4, unarmed: { reach: 0.8, arc: 70, damage: 20, knockback: false } },
};

export function tuningFor(overrides = {}) {
  const out = structuredClone(TUNING);
  for (const [k, v] of Object.entries(overrides)) out[k] = v && typeof v === 'object' && !Array.isArray(v) ? { ...out[k], ...v } : v;
  return out;
}
