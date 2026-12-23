// Component shapes (plain data). Systems own the logic; components only hold state. Listed here so every
// field has one documented home.
import * as THREE from 'three';

// What a controller wants this step. Written by a controller (local input, NPC brain, network), read by sim
// systems. `pressed` holds one-shot actions until a fixed step consumes them.
export const Intent = () => ({
  move: new THREE.Vector2(),       // x right, y forward, camera/aim-relative, length <= 1
  aimYaw: 0,                       // rad (three.js yaw, 0 = +Z)
  aimPitch: 0,                     // deg (negative = looking down)
  aimOrigin: null,                 // Vector3: where the aim ray starts (the camera for players; null = the head)
  aimDir: null,                    // Vector3: the aim ray direction (null = from aimYaw / aimPitch)
  held: new Set(),                 // 'sprint' | 'crouch' | 'aim' | 'fire' | ...
  pressed: new Set(),              // edge-triggered this step
  equip: undefined,                // item id | null (empty hands) | undefined (no request)
});

// Locomotion state the MovementSystem owns
export const Mover = (tuning) => ({
  tuning,
  facing: 0,                       // rad
  sprinting: false, sprintLatched: false, wantSprint: false, sprintSpent: false, stillFor: 0, crouched: false, wasCrouched: false, sprintAgo: 99, aiming: false, turning: false,
  sliding: null,                   // {t, dir, speed}
  slideQueued: null,               // {resume}: slide on landing (crouch in the air, or slid off a ledge)
  turnAnim: null,                  // clip-driven turn in place {name, t, dur, from, scale, track}
  stagger: null,                   // heavy-hit reaction owning the body {name, t, dur, track}
  mantling: null,                  // {name, t, dur, from, to, track, riseEnd, fwdEnd}
  jumpQueued: -1, takeoffIn: -1,
  rootMotion: new THREE.Vector3(), // world displacement requested by actions this step
  moveAngle: 0,                    // travel direction relative to facing (rad), for presentation
});

// Energy for sprinting (and later: melee specials, climbing...). 0..1; regenerates after a delay (StaminaSystem)
export const Stamina = () => ({ value: 1, regenIn: 0 });

// attack: the current strike {name, t, dur, lower, hitAt, hit, track, last, combo, queued, chainAt}
// combo: index of the next strike in the held item's combo; strikeAim: {yaw, pitch} body pose so the strike
// connects on the crosshair (MovementSystem faces it, presentation pitches the spine by it)
// draw: a ranged weapon being drawn {t (s), release, target (crosshair point)}; cooldown: s until the next draw may
// start; lastTarget: the last shot's target (RangedSystem)
export const Combat = () => ({ attack: null, combo: 0, comboUntil: 0, strikeAim: null, draw: null, cooldown: 0, lastTarget: null });

export const Equipment = (def) => ({
  worn: { ...(def.worn ?? {}) },   // socket -> prop
  hotbar: [...(def.hotbar ?? [null])],
  held: def.held ?? null,          // item id in hand_R
  grip: null,
  ammo: { ...(def.ammo ?? {}) },   // ammo kind -> count (ranged weapons spend it)
});

// Tags: { localPlayer: {} } (receives this client's input, camera target), later { npc: {brain} }, { remote: {peer} }
