---
title: Game loop (hunt), health and hit feedback
type: concept
summary: The first loop is a hunt (content/hunts.js): arrive on the beach, kill every islander, respawn at the start if killed. Health is a component every character gets; HealthSystem turns damage into hp, death and regen; hit feedback (burst, flash, kick, hitmarker, numbers, bars) is presentation only.
tags: [gameplay, combat, ui]
code: [src/gameplay/systems/HealthSystem.js, src/gameplay/modes/hunt.js, src/content/hunts.js, src/render/CombatFeedbackView.js, src/render/Particles.js, src/camera/CameraFx.js, src/camera/CameraSystem.js, src/ui/CombatHud.js, src/main.js]
tests: [tests/hunt.mjs]
related: [npc-ai.md, strike-aim.md, melee-combos.md]
status: current
confidence: verified
updated: 2026-12-26
---

TL;DR: the game opens on [the title](title-and-voyage.md); `?mode=hunt` goes straight to the island. A hunt runs `startHunt(game, HUNTS.island)`. You arrive on the beach where the yard path meets the sea (24, −21). Eight islanders (tag `quarry`, 60 hp) stand at the yard, camp, temple and jungle. Kill them all and the hunt is won. If you die, you're back on the beach after 4 s, and the islanders you killed stay dead. `?mode=sandbox` is the old clearing with `?npcs=N`.

## Health (simulation)
- `health` `{hp, max, dead, regen, corpse}` is added to every character by `spawnCharacter` (100, or `def.health`). Spawn tags replace it: the hunt gives the player `regen {delay 6, rate 6}`, and the quarry `corpse: 30`.
- `HealthSystem` is the first sim system, and it's added before `HitReactionSystem`, so its `damage` listener runs first. It:
  - takes hp off and emits `health.change`;
  - at 0, emits `death`, removes `brain` and `perception`, and flags the blow `knockback` (the killing blow knocks the victim down);
  - clears a dead character's intent every step;
  - despawns a corpse after `corpse` s (`despawn`).
- `revive(game, id)` restores full health; the hunt uses it to respawn the player.
- The dead are skipped as targets by perception (`threat`), melee hits and the lock-on.

## Hunt (`gameplay/modes/hunt.js`)
The service `hunt` is `{spec, phase: hunting|won|dead, total, killed, player}`. Events: `hunt.start {total}`, `hunt.progress {killed, total}`, `hunt.won`, `hunt.lost`, `hunt.respawn`. Spots, archetypes (an unknown one falls back to the default) and tuning are content in `content/hunts.js`. The shrine (`build.complete` {site:'shrine'}, environment session) isn't wired in yet.

## Feedback (presentation)
| what | where |
|---|---|
| blood and sparks from the victim's chest, thrown away from the attacker; a bigger burst on a kill | `CombatFeedbackView` + `Particles` (one InstancedMesh pool) |
| hit-stop: as a melee blow lands, the poses of both hold still 46-90 ms by damage, then catch up; the simulation never waits. Not for somebody whose own blow is still coming | `animation/HitStop.js`, `AnimationSystem` |
| hit flash: emissive to white (the local player: a weak red tint) | `CombatFeedbackView.flash` (per-model materials) |
| death: the `hit_knockback` pose held at 0.42, tipping backwards over 0.55 s; a corpse sinks in its last 2.5 s | `CombatFeedbackView` (no death clip yet) |
| view kick on your hits (0.9°), kills (1.6° + shake) and slingshot shots (0.7°); a shake when you're hurt | `CameraFx` (spring + trauma²), applied in `CameraSystem` after the boom. The aim ray is read off the camera, so a kick lifts the aim briefly, as recoil does |
| hitmarker (red and bigger on a kill), rising damage numbers, enemy health bars (only once hurt), your health bar with a trailing chip, a red vignette, the objective and banners | `ui/CombatHud.js` (builds its own DOM and CSS; index.html untouched) |
All the amounts are in the `FX` table and the CSS.

## Checking it in the browser
The audit harness (`tools/audit/harness.mjs` `openGame`) stops the game loop for exact stepping. Drive it with `h.step(n)`, or the page stays frozen at load: models at the origin, and the HUD stuck on its first values. Give screenshots `timeout: 120000` ("waiting for fonts"). SwiftShader rendering takes about 11 cores, so keep checks short, one browser at a time; another session reported that `--use-angle=gl-egl --ignore-gpu-blocklist --enable-gpu` uses the real GPU. Vite reloads the page when anyone edits `src/`, so wait for `__game` again after a reload.

## Gaps (2026-12-26)
- No death clip (procedural fall); a free KinemIQ death clip would replace it.
- Sound: [sound.md](sound.md).
- Enemy bars aren't occluded by walls.
