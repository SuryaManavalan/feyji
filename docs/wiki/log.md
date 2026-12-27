# Wiki log

Append-only. One entry per change: `## [YYYY-MM-DD] ingest|update|lint|decision | title`, then a few lines.
Recent activity: `grep "^## \[" docs/wiki/log.md | tail -5`.

## [2026-12-21] ingest | Wiki created from the strike-aim / combo / gait work
Seeded the layout and conventions ([README](README.md)) from [the design brief](sources/agentic-wiki-conventions.md).
Pages: concepts (animation layering, strike aim, melee combos, root motion), pipelines (anim clips, character
export), runbooks (add an attack clip, KinemIQ intake, audit), 13 gotchas, ADRs 0001–0003, reference (clip spec
options, combat tuning, art direction, animation sources). Art direction and animation sources migrated from agent
memory. Tools added alongside: `tests/assets.mjs`, `tools/audit/{harness,strike-aim,filmstrip}.mjs`,
`tools/blender/clip_trace.py`, `tools/kinemiq/kinemiq.mjs`, `tools/wiki/wiki.py`.

## [2026-12-21] ingest | Production build: systemOf breaks
[systemOf throws in production builds](gotchas/systemof-throws-in-production-build.md) (unfixed; reported by the environment session).

## [2026-12-22] ingest | Stuck in the fall pose on scenery
[stuck-falling-on-scenery](gotchas/stuck-falling-on-scenery.md): exact box ground ray; contact-support grounding.

## [2026-12-22] ingest | Air pose after climbs; camera on stairs
[air-pose-stuck-after-climb](gotchas/air-pose-stuck-after-climb.md), [camera-jitters-on-stairs](gotchas/camera-jitters-on-stairs.md).

## [2026-12-22] ingest | Slingshot in game
[ranged weapons](concepts/ranged-weapons.md): draw/release, projectiles with drop, bow clips, runtime finger hold;
gotcha [KinemIQ popups](gotchas/kinemiq-popups-block-clicks.md). Filmstrip `--action shoot`; the harness waits for the item's own socket.

## [2026-12-22] ingest | Slingshot sighted on the crosshair
[ranged weapons](concepts/ranged-weapons.md): the drawn pose pointed ~40° left (side-on bow stance), worse while moving
(chest lock). Fix: `frame: true` overlays + `procedural.aimLine` bends the spine so head -> fork hits `draw.target`; the
shot leaves along the same line (`ranged.sight`).

## [2026-12-26] ingest | NPC AI: perception, steering, scared islander
[npc-ai](concepts/npc-ai.md): brains write Intent (the player's moveset), sight both ways by raycast, cover search,
scared behaviour; NPCs keep out of the level's `water`. Tests: `tests/npc.mjs` (22).

## [2026-12-26] update | NPCs hide in foliage; they guess whether they're seen
[NPC AI](concepts/npc-ai.md): foliage volumes (`world/foliage.js`, opacities in `content/foliage.js`) dim sight, so
sight is a scalar. Concealment for every mover, shown on the HUD. Cover search covers bushes and the far side of
rocks. The scared islander's states are now calm / wary / scurry / hide / stalk (cover to cover) / attack, and it
mostly stays still in cover. The user found NPCs knew too well whether they were on screen. They now read only the
player's gaze when they can see it (`thinksSeen`, lagged and noisy); the screen value is debug-only.

## [2026-12-26] update | Chased NPCs keep running; swings lock on to enemies
[NPC AI](concepts/npc-ai.md): a chased NPC runs until about 1.5 s pass with no chase or close watching, then
hides. Running/sprinting footsteps are now heard at 9/13 m. [Strike aim](concepts/strike-aim.md): soft lock on a
character within 2.6 m and 35° of the aim; a blow that hits a character doesn't cut the shrubs round it.

## [2026-12-26] update | Hit NPCs are slowed
[NPC AI](concepts/npc-ai.md): a hit slows an NPC to 35% speed for 3 s (`hurtSlow`, easing back over the last 1 s),
so it can be chased down (asked for by the user).

## [2026-12-26] ingest | Game loop: the hunt, health, hit feedback
[Game loop](concepts/game-loop.md): health on every character (HealthSystem: damage, death, regen, corpses), a
hunt mode from content (arrive on the beach, kill 8 islanders, respawn), and hit feedback (blood burst, flash,
camera kick and shake, hitmarker, damage numbers, health bars, vignette). Browser checks: drive the audit harness
with step(), since it stops the loop.
