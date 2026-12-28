# Feyji wiki

> Project knowledge for agents and humans: how the game and its asset pipeline work, how to do common tasks,
> and the traps we already fell into. Generated from page frontmatter by `python3 tools/wiki/wiki.py index`;
> conventions in [README.md](README.md), history in [log.md](log.md).

## Concepts

_how a subsystem works_

- [Animation layering](concepts/animation-layering.md): How a character pose is built each frame: layered clip samples, overlays with envelopes, then procedural post-pose layers.
- [The campaign (plan for the one-hour game)](concepts/campaign.md): Four islands, about an hour - what is new on each, the story beats, who builds what, and the ids and events the parts share.
- [Cloth, flame and the marks of the side goals](concepts/cloth-and-flame.md): How flags wave, how every fire is drawn in one call, and how a side goal's banner is found from afar.
- [Coins, collectibles and things to wear](concepts/collecting-and-wearing.md): Coins, beads, bells and Kadamban's pages lie in the levels or fall from the dead and from breaking jars; the purse keeps them, and the shop sells things for the hero and the ship.
- [Cutscenes](concepts/cutscenes.md): Scenes are data (shots and cues); a simulation clock, a camera on top of the player's, and a view for words and clips.
- [Destructible scenery](concepts/destruction.md): One energy model for blows, shots and falling weight; materials decide what bounces off, models come apart into measured pieces that are rigid bodies.
- [Dialogue](concepts/dialogue.md): Talks are data trees run by a simulation system through Intent; the panel, the voice and the gestures only show them.
- [Dragging things and building sites (the shrine)](concepts/dragging-and-building.md): Empty hands + hold fire drags any loose or rigid thing, alone; with others at its ends and sides it is carried; sites in content take pieces that are let go near their slot, which is how the lingam finishes the shrine.
- [The creeping dread](concepts/dread.md): One hidden 0..1 value that swells now and then and lets go; birds, music, a footstep and the picture (patterns, visions) read it. Never shown to the player.
- [Environment rendering and wind](concepts/environment-rendering.md): How kit models are drawn: shared toon material per kit, fogged ink outlines, one alpha-cut leaf material per sprite atlas (sway, gusts, light through leaves), glow, the painted ground.
- [Faces](concepts/faces.md): Faces read as people through a painted era-MMO look - no ink on the face, light painted into the skin, a soft warm skin ramp, eyes with a lid shadow and a catchlight - and move without face bones (eyes, lids and jaw turned in the vertex shader).
- [Game loop (hunt), health and hit feedback](concepts/game-loop.md): The first loop is a hunt (content/hunts.js): arrive on the beach, kill every islander, respawn at the start if killed. Health is a component every character gets; HealthSystem turns damage into hp, death and regen; hit feedback (burst, flash, kick, hitmarker, numbers, bars) is presentation only.
- [The great temple (king's island)](concepts/great-temple.md): How the Angkor-like temple is built from two kits and laid out, which measurements the fight, the drag and the finale depend on.
- [Island level](concepts/island-level.md): The main test map: a jungle island composed from environment kits, with a temple, camp, masonry yard and forest joined by footpaths.
- [Melee combos and click spam](concepts/melee-combos.md): Combos alternate strikes per item; one buffered click; a strike always lands before the next starts; follow-ups crossfade from the current pose.
- [NPC AI (perception, steering, behaviours)](concepts/npc-ai.md): NPC brains write the same Intent a player's controller does, so enemies move with the player's moveset; sight is a scalar (solid blocks, foliage dims); NPCs guess whether they're seen from the player's gaze, never the screen; the scared islander hides, scurries, stalks cover to cover and ambushes.
- [Frame rate and lag spikes](concepts/performance.md): Which graphics chip really draws the game, how shaders are prepared behind the curtain, what is culled, how sharpness adapts, and how to measure.
- [Static colliders and the broadphase](concepts/physics-broadphase.md): Collider types used by the level, the contract they share, and the grid and bounding spheres that keep a thousand of them cheap.
- [Ranged weapons and projectiles](concepts/ranged-weapons.md): Hold fire to draw, release to shoot; the shot is a point under gravity (bullet drop), swept against the world and capsules, aimed so it lands on the crosshair minus its drop.
- [Root motion](concepts/root-motion.md): Clips play in place; the pipeline exports root travel/yaw tracks and the simulation applies them, so physics owns position.
- [Sky, light and air of the islands](concepts/sky-and-air.md): Every island's mood is one block of data (moods.js) over shared defaults; sky dome, sea, fog chunk, drifting things and grading read it. No extra passes.
- [Sound and music](concepts/sound.md): All sounds are rendered from code; hits climb a raga ladder, and layered music follows the situation.
- [Strike aim](concepts/strike-aim.md): Melee strikes are posed (body yaw + spine pitch) so their exported contact point lands on the crosshair ray at the hit; hits test that same strike segment.
- [The binding](concepts/the-binding.md): The 36 s finale when the lingam is seated - the island is drawn up into an endless hall round a stone that never changes; three blows, each a line of ash, a pillar of light, then quiet, kneeling and flowers.
- [Title, sea chart and restarting](concepts/title-and-voyage.md): The game opens on the ship at sea (its own scene and loop, before the game starts), then a chart of islands, then a voyage that covers the loading; winning or leaving goes back to the chart.
- [Voices and dialogue sound](concepts/voices.md): Spoken lines are synthesized from their text at runtime, with consonants, an accent per people, and text that follows the voice.

## Pipelines

_multi-stage asset flows_

- [Animation clip pipeline](pipelines/anim-clip-pipeline.md): Source GLB (KinemIQ, UE mannequin) -> retarget + sample -> bake with grip IK/holds -> GLB + meta (durations, events, root motion, contacts).
- [Character export (GLB + meta)](pipelines/character-export.md): What stage_export writes next to each character GLB and which runtime module reads each field.
- [Environment kit pipeline](pipelines/environment-kits.md): One spec describes a family of static models that share an atlas: sculpt, low mesh, batched bake, pixel pass, one GLB plus JSON with colliders.

## Runbooks

_step-by-step tasks with a verify step_

- [Add an attack clip](runbooks/add-an-attack-clip.md): From a free KinemIQ clip to a strike that lands on the crosshair: search, download, trace, define, bake, verify.
- [Add an environment model](runbooks/add-an-environment-model.md): From one line in a kit spec to a prop standing on the island.
- [Audit animation and combat](runbooks/audit-animation.md): The checks to run after touching animation, combat or the pipeline, and how to read them.
- [Build many models and look at them quickly](runbooks/build-many-models-fast.md): The shared build queue, pictures on the real graphics card, what made sculpting faster, and how a bake can come out black.
- [Change the island layout](runbooks/change-the-island.md): Move or add things on the test map without blocking paths or breaking the movement course.
- [Intake a KinemIQ clip](runbooks/intake-kinemiq-clip.md): Find and download free mocap clips from the KinemIQ library with the user session cookie passed only via KQ_COOKIE.

## Gotchas

_one trap each: symptom, cause, fix, guard_

- [Air pose stuck after climbing onto something](gotchas/air-pose-stuck-after-climb.md): The air pose ends only on a 'land' event; a mantle started mid-jump ends standing without one, so the jump pose stayed on top of pillars.
- [One baked model is solid black](gotchas/baked-model-is-black.md): An open low mesh fooled the inside-out check, so its faces were flipped and the bake rays missed the sculpt.
- [A failed Blender build still exits 0](gotchas/blender-run-exits-zero.md): run.sh loses the exit code, so a script that crashed looks successful; read the log instead.
- [Body skin pulled by spring bones](gotchas/body-skin-pulled-by-spring-bones.md): Hair, flap and scabbard bones took heat weights on the body, so the chest bulged and folded when posed.
- [Broken things stay standing, only cracked](gotchas/broken-things-stand-cracked.md): Pieces given their bounding boxes as collision shapes overlap from the first step and jam; use boxes of the piece's own volume and let siblings pass through each other briefly.
- [Camera jitters walking up stairs](gotchas/camera-jitters-on-stairs.md): Step-up raises the feet a whole stair in one frame and the camera pivot followed exactly; now a capped, critically damped vertical follow.
- [Chained strikes run a step behind their animation](gotchas/chained-strike-clock-offset.md): Starting a chained strike then `continue`-ing skipped its first time step; the overlay ran ahead by 1-2 steps.
- [Charkit meshing is very slow](gotchas/charkit-meshing-slow.md): Many small numpy calls make BLAS threads fight; use one BLAS thread and forked workers.
- [Bone strokes stick out as poles](gotchas/charkit-strokes-stick-out.md): Projected detail strokes that miss the body stayed in mid-air; they now drop to the nearest surface.
- [Running: head whips and the spear swings every stride](gotchas/chest-lock-swings-held-weapon.md): The chest lock squares the shoulders by twisting the spine; bones the clip held steady (head, weapon hand) then swing with it.
- [The crosshair is not straight ahead of the character](gotchas/crosshair-right-of-centre.md): Over-the-right-shoulder camera: the screen-centre ray runs ~0.55 m right of the character centre line.
- [Ctrl + Shift + W closes the whole browser](gotchas/ctrl-shift-w-closes-the-game.md): Slide (Ctrl), sprint (Shift) and forward (W) together are the browser's shortcut to close the window; it looks like a crash.
- [Eyes drift from the eyelids](gotchas/eyes-drift-from-lids.md): Rigid eyeballs separate from a softly skinned head piece; anchor the face to the Head bone.
- [GLB clips play 25% slow / out of sync with the sim](gotchas/glb-clips-play-slow.md): Blender scene at 24 fps while clips are keyed at 30: the glTF exporter wrote every clip 1.25x long.
- [Shifting glTF clip times corrupts them](gotchas/gltf-shared-times-arrays.md): GLTFLoader shares one times array between tracks of the same sampler input; shifting per track shifts it many times.
- [KinemIQ popups block the download clicks](gotchas/kinemiq-popups-block-clicks.md): A first-visit tour and "New" announcements cover the studio and every click times out; dismiss them, and pick the exact card among visible ones.
- [KinemIQ downloads time out](gotchas/kinemiq-session-expires.md): The download needs a logged-in session cookie; once the user logs out (as advised) it stops working.
- [Game is dark: a level model is missing](gotchas/level-dark-missing-kit.md): A missing environment kit used to stop the whole level loading; it is now skipped with a warning.
- [Walls and arches come out torn and over budget](gotchas/masonry-decimation-tears.md): Decimating a sculpt of many blocks leaves holes and 5x the triangles; build a box per block instead.
- [Procedural bone tweaks accumulate (torso spins)](gotchas/mixer-skips-unchanged-writes.md): three.js' mixer only writes a bone when its sampled value changes, so last frame's procedural adjustment stays and stacks.
- [Ink outline closes small holes](gotchas/outline-closes-small-holes.md): Eye slits in a mask looked solid dark because the inverted-hull outline is wider than the slit.
- [Real-time browser probes miss fast swings](gotchas/realtime-screenshots-too-coarse.md): Software-rendered headless pages run ~12–20 fps; a sword cut crosses the screen in ~50 ms.
- [A clip played backwards looks played backwards](gotchas/reversed-clip-reads-as-reversed.md): Reversing a forehand to get a backhand hits the right spot but reads as rewound motion.
- [Short strikes fade out before they land](gotchas/short-strike-faded-before-hit.md): With a 0.3 s fade-out, a 0.37 s clip whose hit is at 0.25 s plays at 50% (or 0%) weight at its hit.
- [A prop's axis: Blender +Y is three.js -Z](gotchas/socket-axis-blender-y-is-three-minus-z.md): glTF Y-up conversion turns an empty/prop local +Y into local -Z; reading socket column 1 in three.js gives the wrong axis.
- [Strike pitch must rotate through the real spine joints](gotchas/strike-pitch-follows-the-stance.md): Solving pitch about one fixed pivot is off by 5–10° for strikes in deep stances, where the spine joints sit much lower.
- [Character stuck in the fall pose while standing on scenery](gotchas/stuck-falling-on-scenery.md): Box tops read up to 2 cm low and wedged/ridge spots had no ray hit, so the controller never landed and the air pose played while standing still.
- [game.systemOf throws in production builds](gotchas/systemof-throws-in-production-build.md): systemOf looks systems up by constructor.name, which vite build minifies; spawning a character throws in production (dev is fine).
- [Browser audits die mid-run](gotchas/vite-reload-kills-browser-audits.md): Editing src/ while an audit runs makes Vite reload the page; other sessions' half-finished work can also stop the page loading.

## Decisions

_ADRs, immutable once accepted_

- [The simulation times clips from pipeline meta](decisions/0001-sim-times-clips-from-meta.md): Gameplay (hits, root motion, chaining) reads clip timing from meta JSON, never from the animation runtime; the GLB must match it.
- [A strike always lands before the next one starts](decisions/0002-strikes-land-before-the-next.md): Click spam buffers one follow-up which starts recover s after the current hit; no animation cancel before contact.
- [Strikes aim at the crosshair by posing the body](decisions/0003-aim-strikes-by-posing-the-body.md): Yaw the body and pitch the spine (solved from exported contact points) instead of IK on the arm or hit-anywhere-in-an-arc.
- [Environment models are kits with one shared atlas](decisions/0004-environment-as-shared-atlas-kits.md): A spec describes a family of models that bake to one atlas and one GLB, and the level instances them.

## Reference

_facts and tables_

- [Animation sources](reference/animation-sources.md): Mocap is the animation base (free KinemIQ clips, Mixamo for acting); procedural only as tweaks on top.
- [Art direction](reference/art-direction.md): Stylized-realistic late-2000s MMO look, emulated (never copied), with a Megabonk-like pixel texture pass.
- [Cannibal islander gear and camp](reference/cannibal-gear.md): Lore limits, the uncanny masks and why they work, jawbone club, blowpipe, body paint, and the camp's own kit.
- [Cannibal islander](reference/cannibal-islander.md): Gaunt albino enemy built by the standard character pipeline; spawned with G; has no AI yet.
- [Charkit creature parts](reference/charkit-creature-parts.md): Reusable parameters and modules for bony bodies, long hair, torn cloth and diseased skin, added for the islander.
- [Chola galley](reference/chola-galley.md): The hero's ship at the landing; what is history, what is invented, how it is built, its sockets, and how to make a bigger one.
- [Clip spec options](reference/clip-spec-options.md): Every key a clip dict in clips.py understands, what it does, and an example.
- [Combat tuning](reference/combat-tuning.md): Per-weapon melee numbers and the shared attack tuning, with where they live.
- [Environment models](reference/environment-models.md): The setting and period rules, and every model in the environment kits.
- [Rock weapon](reference/rock-weapon.md): The islanders' hand stone: model and melee bash exist; finding, picking up and throwing it are not built.
- [The ship's crew](reference/ship-crew.md): Four Tamil sailors whose bodies, skin and clothes follow from their work; built from shared charkit parts.
- [Slingshot model](reference/slingshot.md): Forked-branch slingshot for the left hand; cords and pouch follow the drawing hand through three morph targets.
- [Zombie clips](reference/zombie-clips.md): The shambling clip set: which source drives which cycle, what is mirrored, and licence status.

## Sources

_pointers to raw research, never rewritten_

- [Agentic wiki conventions](sources/agentic-wiki-conventions.md): Design brief this wiki follows: AGENTS.md/CLAUDE.md, skills, Karpathy-style LLM wiki, page types and lint.
- [Cosmic horror research](sources/cosmic-horror-research.md): How Bloodborne, Amnesia and others build cosmic horror; the basis for how the spirit looks, sounds and plays.
- [Fortnite movement, camera and controls research](sources/fortnite-movement-research.md): Research report used as the reference for movement, camera and controls feel.
- [Melee combat research](sources/melee-combat-research.md): Attack turns, announced blows, enemies that give each weapon a use, block and parry, the boss as an exam; and what we took from it.
- [Psychedelic spaces research](sources/psychedelic-spaces-research.md): What DMT spaces and beings are said to look like, how fractal renders are made, and the flash limits; the basis for the visions.
