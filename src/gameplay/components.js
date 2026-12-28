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
  skip: false,                     // end the cutscene (CutsceneSystem)
  talk: null,                      // in a talk (DialogueSystem): 'next' | {choose: option index} | 'leave'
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
  load: null,                      // share of the speed left while dragging or carrying (DragSystem)
  faceYaw: null,                   // rad: carrying, the body faces the stone, whatever the aim says
  tow: null,                       // {x, z} m/s: moves with the stone it carries, in place of the intent (companions/carry.js)
  jumpQueued: -1, takeoffIn: -1,
  rootMotion: new THREE.Vector3(), // world displacement requested by actions this step
  moveAngle: 0,                    // travel direction relative to facing (rad), for presentation
});

// Energy for sprinting (and later: melee specials, climbing...). 0..1; regenerates after a delay (StaminaSystem)
export const Stamina = () => ({ value: 1, regenIn: 0 });
// hit points (HealthSystem): regen {delay, rate} heals after `delay` s unhurt; corpse: s before a body despawns
export const Health = (max = 100, { regen = null, corpse = null } = {}) => ({ hp: max, max, dead: false, regen, corpse, hitAt: null, diedAt: null });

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

// What an NPC knows about its threat (PerceptionSystem fills it; see there for each field). Cones in degrees
// (full angles), ranges and hearing radii in metres.
export const Perception = (cfg = {}) => ({
  sight: { hfov: 150, vfov: 110, range: 35, ...cfg.sight },         // its own eyes (wide: peripheral vision)
  watchCone: { hfov: 84, vfov: 54, range: 60, ...cfg.watchCone },   // a player's screen (camera hfov 80 + a margin)
  hearing: { crouch: 1.2, walk: 2.5, run: 9, sprint: 13, ...cfg.hearing },   // footsteps: a running chaser is heard
  hostile: cfg.hostile ?? ['localPlayer', 'remote'],                // tags of what it watches for
  hz: cfg.hz ?? 10, fade: cfg.fade ?? 0.08, backAngle: cfg.backAngle ?? 110,
  // reading whether it's being looked at: gaze within `at` deg = straight at it, past `way` = not; only once it
  // sees `minSee` of the threat; beliefs lag `react` s, are off by up to `misjudge`, ebb at `ebb`/s out of sight;
  // `feels` = the belief that counts as "it's seen me" (safeFor)
  gaze: { at: 10, way: 32, minSee: 0.2, react: 0.6, misjudge: 0.12, ebb: 0.15, feels: 0.3, ...cfg.gaze },
  target: null, sees: 0, heard: false, awareness: 0, seen: 0, watched: 0, exposure: 0, dist: Infinity, facingAway: false,
  seenFor: 0, unseenFor: 99, sawFor: 0, lostFor: 99, lastSeen: null, targetLook: null, thinksSeen: 0, safeFor: 99,
});

// NPC brain state (NpcBrainSystem): kind = behaviour (gameplay/ai/behaviors), state = its current state, cfg =
// the behaviour's tuning, nav = steering memory (gameplay/ai/steer.js)
export const Brain = (kind, cfg = {}) => ({ kind, cfg, state: null, since: 0, time: 0, home: null, goal: null, nav: {}, mem: {} });

// Someone who can be spoken to (DialogueSystem): tree in content/dialogue.js; post {at, facing}: where they stand;
// seen: options already chosen; near: the player is by them; barkAt: when they last called out
export const Talk = (tree, post) => ({ tree, post, seen: new Set(), near: false, barkAt: -99 });

// Tags: { friend: {} } (on the player's side: friends.js), { localPlayer: {} } (receives this client's input, camera target), later { npc: {brain} }, { remote: {peer} }
