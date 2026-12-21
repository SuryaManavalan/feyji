# Character pipeline

Characters are code: one `spec.py` per character, built from reusable primitives, compiled to a
rigged, animated, textured GLB for Three.js. Everything runs headless; Blender doesn't need to be open.

```
assets/characters/<name>/spec.py     what the character is (proportions, face, outfit, palette, budgets)
tools/charkit/                       reusable sculpt kit (numpy SDFs, runs in .venv)
  sdf.py         primitives (ellipsoid, round cone, chain, box, torus, lens2, ...), smooth booleans,
                 project/stroke (brush strokes laid on a surface: creases, folds, brows, moustache pads),
                 narrow-band meshing
  humanoid.py    Humanoid(height, shoulder_width, muscle, belly, limb_girth, ...) -> landmarks + body SDF parts
  face.py        Face(...) -> head SDF in anatomical layers (skull, brow, eyelids, cheeks, nose, mouth, jaw, ears,
                 surface strokes); ~40 parameters incl. expression (brow_furrow, squint, mouth_corners) and age
  garments.py    shell_garment, strap, tapered_drape, wrap_band, belt, rope_loop, hanging_cords, bead_ring,
                 pendant, limb_cuff, baggy_shorts, hanging_panel, cuirass, hair_cap, hair_bun, headband,
                 moustache(style), brows; tag('brass', part) labels sub-parts for paint rules
  props.py       sheathed_sword, round_shield, conch, spear
  paint.py       Paint(v, tags, faces).fill/where/blend + masks (tag, zband, ellipsoid, falloff, limb_stripes,
                 cavity/ridge from curvature, near_line, noise); Paint.face(face) = painterly face
                 (colour zones, lids, lash line, brows, lips, stubble); Paint.eyes(face) = iris/sclera
  spec.py        Piece(sdf, budget, mat, paint, rig, ...) / Character(...)
  mesh_character.py   meshes every SDF piece -> assets/out/<name>/sdf/*.npz
tools/blender/
  build_character.py  stages: low | bake | rig | export | review | all
  lib/kit.py          mesh/scene helpers, review renders
  lib/shade.py        bake material plumbing, Cycles bake helpers
  lib/matlib.py       material classes (skin, hair, cloth, linen, leather, leather_grid, rope, bead, brass, ...)
  lib/rig.py          humanoid armature from landmarks (Mixamo names), heat/transfer/rigid weighting
  lib/anim.py         procedural idle / walk / run cycles (parameters per character via Character.motion)
```

## Build a character

```bash
npm run mesh -- chola_warrior            # SDF -> npz   (add piece names to rebuild only those)
npm run char -- chola_warrior all        # low -> bake -> rig -> export -> review
npm run dev                              # http://localhost:5173/?c=chola_warrior
```

Iterate on one part in ~20 s (no bake; paint shown as vertex colour, plus a clay view):

```bash
tools/lab.sh chola_warrior face            # face SDF + head pieces -> assets/out/<name>/lab/sheet_face.png
tools/lab.sh chola_warrior shield --step 0.002
```

Review renders land in `assets/out/<name>/review/`; stitch them with
`python3 tools/blender/sheet.py out.png a.png b.png ...`.

## Make a new character

Copy `assets/characters/chola_warrior/spec.py` and change what differs:

- **Body / face:** `Humanoid(height=1.80, shoulder_width=1.1, muscle=1.2, belly=1.3, face=Face(jaw_width=1.15, nose_length=1.2))`
- **Outfit:** add, remove or re-parameterize pieces. Each `Piece` gives its SDF, triangle budget, material class,
  paint rule, and rig mode: `'skin'` (body only), `'transfer'` (follows the body's weights, used for clothing)
  or a bone name (rigid, used for props and hair).
- **Palette / paint:** colours by name; `solid('leather', 0.6, brass=('brass', 0.3, 1.0))` paints tagged fittings.
- **Motion:** `Character(motion={'walk': {'hip': 20, 'bounce': 0.015}})` to restyle the gait.

Pieces worth knowing: `Humanoid.split_at_neck()` makes the head its own finely meshed piece (needed for
eyelids at game resolution); `keep_regions` are listed general -> specific (head, then eyes) with nested
budgets; `hi_subdiv` subdivides a bake source so fine painted lines stay crisp.

Conventions: metres, Z-up, faces -Y, A-pose. Sizes in the kit were sculpted at 1.72 m and scale with `height`.

## Swappable props (weapons)

Props live in `assets/props/<name>/spec.py` (a `Prop`) and go through the same pipeline:
`npm run mesh -- <prop>` then `npm run char -- <prop> all` → `public/models/props/<prop>.glb` + `.json`.

- **Socket space**: every prop is built with the grip centre at the origin, +Y toward the business end
  (tip/head), +Z the palm normal. Any prop fits any socket.
- **Sockets**: `Character.sockets = [Socket(name, bone, origin, y_axis, z_axis)]` (rest pose). The rig stage
  adds an empty `socket_<name>` parented to the bone; it exports as a child node of the joint.
- **Grip classes**: `Character.grips = {grip: {'ik': {cycle: [...]}, 'motion': {cycle: {...}}}}` bakes clip
  variants `<cycle>@<grip>` (e.g. `walk@polearm`). A prop's `grip` picks the variants while it is held;
  with no prop the plain clips play. Holds use `{'orient': bone, 'rest': (a, b), 'world': (a, b)}` to aim the
  hand (and so the prop's +Y/+Z), plus ordinary 2-bone IK tuples.
- **Runtime**: `character.equip('hand_R', 'mace')` loads/clones the prop, parents it to the socket and
  crossfades to the matching clip variant (phase-matched). `Character.loadout` sets the default.
  In the viewer, Q cycles spear / mace / unarmed.
- **More sockets**: `hip_L` (rides the sword's spring bone) and `back` (rides the shield's) take worn props
  (`sword_sheathed`, `scabbard`, `shield`). A held prop can declare `holster=(socket, prop)`: while the drawn
  `sword` is in `hand_R`, `hip_L` shows the empty `scabbard`; otherwise the loadout default comes back.

## One-shots (attack, jump)

`anims` may list one-shot cycles (`oneshot=True` in `anim.CYCLES`): first pose = neutral so they blend from
any loop. Grip variants can swap the cycle (`'motion': {'attack': {'cycle': 'attack_thrust'}}`) and key the
weapon aim over it (`{'orient': ..., 'keys': [(phase, dir)], 'palm': ...}`). Jumps use
`ground='windows'` (feet pinned only before takeoff / after landing). `events` (e.g. `hit`, `land`, as
phases) are exported to the JSON; `character.eventTime('attack', 'hit')` gives seconds.
Runtime: `character.action('attack' | 'jump')`; locomotion resumes when it finishes. Viewer: F / Space.
Available: `attack` (punch, unarmed), `attack_swing` (one-hand chop), `attack_thrust` (spear lunge), `jump`.

## Pre-made clips (retargeting)

Drop glTF clips into `assets/anims/src/` and reference them from a cycle in `anim.CYCLES`:
`dict(source='Walk_-_forwards', ground='offset', oneshot=False, track=False, root_motion=False)`.
`lib/retarget.py` maps the source skeleton onto ours (bone maps are data: `retarget.MAPS`; `ue_mannequin` covers
the KinemIQ/UE-style rigs), transferring world-space rotation deltas from each rig's own rest pose with a per-bone
rest alignment, and scaling pelvis travel by leg length. Then the usual layers apply on top: grip holds, IK,
`damp` (pull a bone toward its clip-average, e.g. a calmer spear arm), extra channels, spring bones.
- loops are made in place; their speed comes from the removed drift, and `lstep` (left heel strike phase) is
  recorded so the runtime can phase-lock gaits
- `track=True`: the hand follows the prop the clip carries (sword clips), so our weapon takes the clip's aim;
  one-shots get an automatic `hit` event at the blade's fastest point
- `root_motion=True`: horizontal pelvis travel is stripped and exported as a track (`meta.root_motion`)
- jump take-off gets an automatic `takeoff` event (first frame the feet leave the floor)
The procedural cycles stay available (`walk_proc`, `attack_thrust`, …) for characters without clips.

## Runtime: physics + layered animation

- `src/physics.js`: fixed-step `World` with static colliders (heightfield, sphere, oriented box), dynamic sphere
  `Body`s, and a kinematic capsule `CharacterController` (collide-and-slide, footprint ground probe, slope limit,
  step-up, ground snap, coyote time, land/leave events).
- `src/player.js`: input -> capsule; jump = anticipation from the clip, impulse at its `takeoff` event; root motion
  from one-shots goes back into the capsule. Tuning in `TUNING`.
- `src/character.js` `Character`: per-frame weighted samples on two layers (`lo` = hips + legs, `up` = spine
  up). Locomotion is a speed blend-space (idle/walk/run, phase-locked by distance travelled); air scrubs the jump
  clip by vertical velocity; one-shot overlays (`attack`, `draw`, `jump_land`) take the upper body and only take
  the legs when standing still, so attacks work on the move.
