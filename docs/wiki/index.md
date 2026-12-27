# Feyji wiki

> Project knowledge for agents and humans: how the game and its asset pipeline work, how to do common tasks,
> and the traps we already fell into. Generated from page frontmatter by `python3 tools/wiki/wiki.py index`;
> conventions in [README.md](README.md), history in [log.md](log.md).

## Concepts

_how a subsystem works_
- [NPC AI (perception, steering, behaviours)](concepts/npc-ai.md): NPC brains write the same Intent a player's controller does, so enemies move with the player's moveset; sight is a scalar (solid blocks, foliage dims); NPCs guess whether they're seen from the player's gaze, never the screen; the scared islander hides, scurries, stalks cover to cover and ambushes.
- [Ranged weapons and projectiles](concepts/ranged-weapons.md): Hold fire to draw, release to shoot; the shot is a point under gravity (bullet drop), swept against the world and capsules, aimed so it lands on the crosshair minus its drop.

- [Animation layering](concepts/animation-layering.md): How a character pose is built each frame: layered clip samples, overlays with envelopes, then procedural post-pose layers.
- [Game loop (hunt), health and hit feedback](concepts/game-loop.md): The first loop is a hunt (content/hunts.js): arrive on the beach, kill every islander, respawn at the start if killed. Health is a component every character gets; HealthSystem turns damage into hp, death and regen; hit feedback (burst, flash, kick, hitmarker, numbers, bars) is presentation only.
- [Melee combos and click spam](concepts/melee-combos.md): Combos alternate strikes per item; one buffered click; a strike always lands before the next starts; follow-ups crossfade from the current pose.
- [Root motion](concepts/root-motion.md): Clips play in place; the pipeline exports root travel/yaw tracks and the simulation applies them, so physics owns position.
- [Strike aim](concepts/strike-aim.md): Melee strikes are posed (body yaw + spine pitch) so their exported contact point lands on the crosshair ray at the hit; hits test that same strike segment.

## Pipelines

_multi-stage asset flows_

- [Animation clip pipeline](pipelines/anim-clip-pipeline.md): Source GLB (KinemIQ, UE mannequin) -> retarget + sample -> bake with grip IK/holds -> GLB + meta (durations, events, root motion, contacts).
- [Character export (GLB + meta)](pipelines/character-export.md): What stage_export writes next to each character GLB and which runtime module reads each field.

## Runbooks

_step-by-step tasks with a verify step_

- [Add an attack clip](runbooks/add-an-attack-clip.md): From a free KinemIQ clip to a strike that lands on the crosshair: search, download, trace, define, bake, verify.
- [Audit animation and combat](runbooks/audit-animation.md): The checks to run after touching animation, combat or the pipeline, and how to read them.
- [Intake a KinemIQ clip](runbooks/intake-kinemiq-clip.md): Find and download free mocap clips from the KinemIQ library with the user session cookie passed only via KQ_COOKIE.

## Gotchas

_one trap each: symptom, cause, fix, guard_

- [Air pose stuck after climbing onto something](gotchas/air-pose-stuck-after-climb.md): The air pose ends only on a 'land' event; a mantle started mid-jump ends standing without one, so the jump pose stayed on top of pillars.
- [Camera jitters walking up stairs](gotchas/camera-jitters-on-stairs.md): Step-up raises the feet a whole stair in one frame and the camera pivot followed exactly; now a capped, critically damped vertical follow.
- [Chained strikes run a step behind their animation](gotchas/chained-strike-clock-offset.md): Starting a chained strike then `continue`-ing skipped its first time step; the overlay ran ahead by 1-2 steps.
- [Running: head whips and the spear swings every stride](gotchas/chest-lock-swings-held-weapon.md): The chest lock squares the shoulders by twisting the spine; bones the clip held steady (head, weapon hand) then swing with it.
- [The crosshair is not straight ahead of the character](gotchas/crosshair-right-of-centre.md): Over-the-right-shoulder camera: the screen-centre ray runs ~0.55 m right of the character centre line.
- [GLB clips play 25% slow / out of sync with the sim](gotchas/glb-clips-play-slow.md): Blender scene at 24 fps while clips are keyed at 30: the glTF exporter wrote every clip 1.25x long.
- [Shifting glTF clip times corrupts them](gotchas/gltf-shared-times-arrays.md): GLTFLoader shares one times array between tracks of the same sampler input; shifting per track shifts it many times.
- [KinemIQ popups block the download clicks](gotchas/kinemiq-popups-block-clicks.md): A first-visit tour and "New" announcements cover the studio and every click times out; dismiss them, and pick the exact card among visible ones.
- [KinemIQ downloads time out](gotchas/kinemiq-session-expires.md): The download needs a logged-in session cookie; once the user logs out (as advised) it stops working.
- [Procedural bone tweaks accumulate (torso spins)](gotchas/mixer-skips-unchanged-writes.md): three.js' mixer only writes a bone when its sampled value changes, so last frame's procedural adjustment stays and stacks.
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

## Reference

_facts and tables_

- [Animation sources](reference/animation-sources.md): Mocap clips from the free KinemIQ library are the animation base; procedural only as tweaks on top.
- [Art direction](reference/art-direction.md): Stylized-realistic late-2000s MMO look, emulated (never copied), with a Megabonk-like pixel texture pass.
- [Clip spec options](reference/clip-spec-options.md): Every key a clip dict in clips.py understands, what it does, and an example.
- [Combat tuning](reference/combat-tuning.md): Per-weapon melee numbers and the shared attack tuning, with where they live.

## Sources

_pointers to raw research, never rewritten_

- [Agentic wiki conventions](sources/agentic-wiki-conventions.md): Design brief this wiki follows: AGENTS.md/CLAUDE.md, skills, Karpathy-style LLM wiki, page types and lint.
- [Fortnite movement, camera and controls research](sources/fortnite-movement-research.md): Research report used as the reference for movement, camera and controls feel.
