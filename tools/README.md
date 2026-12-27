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
  anatomy.py     bony layers for Humanoid(details=(...)): ribs(count), sternum, spine_beads, scapulae, collarbones,
                 joint_knobs(extra), tendons, hollows (starved, aged or monstrous bodies)
  hair.py        long_hair(body, [(side, azimuth, length, opts)]): flat locks from a centre part, draped off the body
  bones.py       long_bone, rib, human_skull, beast_jaw, snapped: bones and teeth for props, jewellery and camps
  masks.py       mask_shell (a parametric Face hollowed to fit a wearer), grin, stitches
  rags.py        skirt_volume, ragged_cloth: torn wraps and flaps (hem heights by angle, tatters, holes)
  props.py       sheathed_sword, round_shield, conch, spear, mace, sword, rock, slingshot, axe, maul
  paint.py       Paint(v, tags, faces).fill/where/blend + masks (tag, zband, ellipsoid, falloff, limb_stripes,
                 cavity/ridge from curvature, near_line, noise); patches (blotchy pigment), lesion (sores); Paint.face(face) = painterly face
                 (colour zones, lids, lash line, brows, lips, stubble); Paint.eyes(face) = iris/sclera
  spec.py        Piece(sdf, budget, mat, paint, rig, ...) / Character(...)
  mesh_character.py   meshes every SDF piece -> assets/out/<name>/sdf/*.npz
tools/blender/
  build_character.py  thin CLI: <name> low | bake | pixel | rig | export | review | all (props skip rig)
  lab_render.py       paint-as-vertex-colour + clay renders of one part (tools/lab.sh)
  stages/             one module per pipeline stage
    common.py         spec named on the command line (CH, BODY, NAME), output paths, npz/subdivide/mesh_from
    primitives.py     non-SDF pieces built in Blender (eyes); register new kinds in PRIMITIVES
    low.py            decimate to budgets (keep_regions), UV unwrap + density + pack     -> low.blend
    bake.py           paint rules -> vertex attrs, hi -> lo bakes, AO composite          -> tex/*.png
    pixel.py          pixel-art maps                                                     -> tex/px_*.png
    material.py       final in-game material (shared by rig and prop export)
    rig.py            armature, weights, dangles, sockets, animation + grip variants     -> rigged.blend
    export.py         character GLB + json sidecar; prop GLB + json; style_meta
    review.py         turnaround / animation renders (characters and props)
  lib/kit.py          mesh/scene helpers, review renders
  lib/shade.py        bake material plumbing, Cycles bake helpers
  lib/matlib.py       material classes (skin, hair, cloth, linen, leather, leather_grid, rope, bead, brass, ...)
  lib/pixel.py        pixel-art palette / downsample helpers
  lib/rig.py          humanoid armature from landmarks (Mixamo names), heat/transfer/rigid weighting
  lib/retarget.py     retarget pre-made glTF clips onto the charkit rig (bone maps per source skeleton)
  lib/anim/           animation library; `import anim` re-exports the flat API (anim.CYCLES, anim.bake_cycle, ...)
    poser.py          Poser (FK, 2-bone IK, orient, keying), axes, base pose
    channels.py       periodic spline (cyc) + per-bone channel evaluation
    procedural.py     hand-keyed cycles (WALK, RUN, IDLE, ATTACK_*, JUMP); tuned per character via Character.motion
    clips.py          pre-made clip definitions (CLIP_*, DIRECTIONAL, MOVES), SOURCES dir, sample_source
    holds.py          IK / aim / follow-grip holds layered after the channels
    ground.py         sole contact points for the ground pass
    dangles.py        spring-simulated secondary bones
    library.py        CYCLES registry (add new cycles here), DEFAULTS, merge, available
    bake.py           bake_cycle: one cycle -> action + NLA track (events, root motion, speed)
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

`Piece.anchor = (bone, w0, w1, z0, z1)` pulls skin weights toward one bone over a height range: use it on a separate
head piece whose face must stay rigid with the eyeballs, or on a skirt that should follow the thighs only partly.
Spring bones (`dangles`) never take weights on other pieces: they move only the pieces their `Dangle` lists.

Whole painted sculpt without baking: `tools/lab.sh <name> all --no-mesh`. Meshing runs on several processes
(`CHARKIT_JOBS`, default up to 12); `npm run mesh -- <name> <piece> --lo-only` skips the fine bake source.

Conventions: metres, Z-up, faces -Y, A-pose. Sizes in the kit were sculpted at 1.72 m and scale with `height`.

## Swappable props (weapons)

Props live in `assets/props/<name>/spec.py` (a `Prop`) and go through the same pipeline:
`npm run mesh -- <prop>` then `npm run char -- <prop> all` → `public/models/props/<prop>.glb` + `.json`.

- **Socket space**: every prop is built with the grip centre at the origin, +Y toward the business end
  (tip/head), +Z the palm normal. Any prop fits any socket.
- **Moving parts**: `Prop.drives` + `Piece.drive` export morph targets the game sets (slingshot pouch and cords); `Prop.meta`
  adds facts to the JSON.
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
- `mirror=True` swaps left and right (one sideways clip serves both directions)
- `ZOMBIE` in `clips.py` is a shambling set (idle, walk, run, scratch, bite); a character opts in per cycle with
  `Character.motion = {'walk': {'cycle': 'zombie_walk'}, ...}` (see `cannibal_islander`)
- jump take-off gets an automatic `takeoff` event (first frame the feet leave the floor)
The procedural cycles stay available (`walk_proc`, `attack_thrust`, …) for characters without clips.

## Environment kits

Rocks, ruins, trees, plants, mushrooms, camp gear, the cannibals' camp and the hero's ship are **kits**: one `assets/environment/<kit>/spec.py` describes a
family of static models that share one baked atlas and export as one GLB with a node per model, so the game can
instance them. Setting: Southeast Asian jungle island, early first millennium CE (dry-laid laterite and sandstone,
corbelled openings instead of true arches, lashed poles, hides, thatch; no nails, sawn boards or metal fittings).

```bash
npm run mesh:env -- ruins [model ...]    # sculpts, low meshes, leaf cards -> assets/out/ruins/sdf/  (name models to redo only those)
npm run env -- ruins all                 # low, bake, pixel, export, review  -> public/models/env/ruins.glb + .json
npm run pieces                            # every kit: how each model comes apart -> public/models/env/pieces.json (destruction)
python3 tools/blender/sheet_grid.py ruins   # contact sheet of every model  -> assets/out/ruins/review/_sheet.png
```
Stages can be listed: `npm run env -- ruins export,review` (enough after changing colliders, or leaves with `mesh:env -- ruins --leaves`).

- `tools/charkit/env/` (ships: `ship.py`, `patches.py`, `statuary.py`, see `docs/wiki/reference/chola-galley.md`): `kit.py` (Kit, Model, EnvPiece, colliders), `shapes.py` (turned / stepped profiles, `Members` for
  blocks, poles and planks, `sheet` for hides), `stonework.py`, `growth.py`, `camp.py`, `paint.py` (stone, bark, timber, hide
  rules + `ENV_PALETTE`), `leafart.py` (the shared foliage sprite atlas, drawn in code), `foliage.py` (`Cards`: fronds,
  rosettes, crowns, tufts, hanging strands)
- `tools/blender/stages/env.py` (stages), `lib/matlib_env.py` (`env_*` material classes)
- **Model space**: metres, Z-up, origin on the ground at the footprint centre; geometry reaches a little below z = 0.
- **A model** is `Model(pieces, foliage, colliders)`. Pieces are sculpted (`sdf`, decimated to `budget`), sculpted with a
  hand-built low mesh (`built(Members)`), or parametric sheets (`surf=sheet(fn)`). Leaves skip the bake.
- **Colliders** are part of the model: `box_col`, `cyl_col`, `ball_col`, or `hull_col()`, measured from the finished mesh.
- A new variant is usually one line in the spec: `'boulder_d': rock(lambda: boulder((0.9, 0.6, 0.5), seed=44), 200, 0.018, [hull_col()])`.

Masonry (many blocks) uses `Members.low_blocks()` as its low mesh and turned pottery uses `shapes.lathe()`: decimating those
sculpts tears them. After moving things on the island or changing a kit's colliders, run `npm run test:island`.

## Runtime

The game side is described in `ARCHITECTURE.md` (layers, frame schedule, where new features go). What the
runtime reads from this pipeline: `<name>.glb` (mesh, rig, clips) and `<name>.json` (`durations`, `events`,
`root_motion`, `locomotion` angles/speeds per directional clip, sockets, style), loaded by
`src/render/CharacterModel.js` (visuals) and `src/animation/MotionData.js` (clip facts the simulation also uses).
