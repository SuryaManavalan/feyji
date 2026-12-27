---
title: Cutscenes
type: concept
status: current
summary: Scenes are data (shots and cues); a simulation clock, a camera on top of the player's, and a view for words and clips.
tags: [cutscene, camera, animation, dialogue]
code: [src/content/cutscenes.js, src/gameplay/systems/CutsceneSystem.js, src/camera/CutsceneCamera.js, src/ui/CutsceneView.js, tests/cutscene.mjs]
updated: 2026-12-27
---

A scene is a list of shots in `src/content/cutscenes.js`: where the camera is and looks (from, to), and cues (`say`, `act`, `face`, `cry`)
timed from the start of their shot. Points are given in the ship's frame, from a person's feet, or in the level.

- **Three parts.** `CutsceneSystem` (sim) keeps the clock, holds the player's Intent empty and turns people. `CutsceneCamera` runs after
  `CameraSystem` and overwrites the camera, then eases round the hero into the player's view. `CutsceneView` has bars, subtitles, clips and "hold Space to skip".
- **Everyone waits:** dialogue, perception and NPC brains return early while `services.cutscene.active` is set. The first islander stands 14 m from the start.
- **It waits for its cast** (people load after the hunt starts), black until then, and gives up after 12 s.
- **When it plays:** a hunt's `intro`, once per browser tab, not in automated browsers. `?intro=1` forces it, `?intro=0` stops it.
- **Speech must fit its shot:** `npm run test:cutscene` measures every line with the voice's own timing.
- **Acting clips** go in the person's spec (`anims=CIVILIAN + ('point_forward',)`); names in `ACTING`, `tools/blender/lib/anim/clips.py`.
- **Look at every shot.** Ropes, posts and the steering oar cross faces; the numbers don't show it.

Not there yet: faces don't move (no jaw, blink or eye bones), and the ship lies at the beach throughout, it doesn't sail.
See [dialogue](dialogue.md) and [ship's crew](../reference/ship-crew.md).
