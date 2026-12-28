---
title: Sky, light and air of the islands
type: concept
summary: Every island's mood is one block of data (moods.js) over shared defaults; sky dome, sea, fog chunk, drifting things and grading read it. No extra passes.
tags: [render, world, art]
code: [src/world/atmosphere.js, src/world/sky/moods.js, src/world/sky/dome.js, src/world/sky/drift.js, src/world/sky/paint.js, src/render/air.js, src/render/grade.js, src/world/island.js]
related: [environment-rendering.md, title-and-voyage.md, dread.md]
status: current
confidence: observed
updated: 2026-12-27
---

TL;DR: change `src/world/sky/moods.js` (what each value means: `LOOK` in `atmosphere.js`). A level takes its mood with `...MOODS.<id>`.

| part | how | cost |
|---|---|---|
| sky | one dome: clouds from a 256 px noise tile, banks of cloud and far lands from a height profile round the horizon, sun or moon, stars, aurora, rainbow | 1 draw |
| sea | one plane: reflects the sky's own functions, foam from the noise tile, rings of rain | 1 draw |
| haze, mist, cloud shadows, caustics, wet ground, rim on people | three's fog chunks replaced (`render/air.js`), so every material has them | a few instructions a pixel |
| leaves, petals, ash, fireflies, rain, mist banks, shafts | `sky/drift.js`, moved in the vertex shader | 1 draw each |
| grading | inside the `OutputPass` that is there anyway (`render/grade.js`) | no pass |

## Invariants
- The dome and the fog use the same `airHaze()`: that is why land fades into the sky with no seam. Change it in one place.
- `render/air.js` must be imported before materials compile; its uniforms are plain objects shared by reference, as in `dread/morph.js`. All zero = three's own fog.
- `vAir.w` is 1 on skinned meshes: people are fogged less and get a rim of light. Fights stay readable through `people` in the mood, not by lighting the whole scene.
- The swell formula in the sea's vertex shader is repeated in `SeaScene.js`.
- The sunrise: service `daylight.set(k)`, 0..1. The light goes out at `SWAP`, changes sides (`dawn.light.from`) and comes back, because the moon and the sun stand on opposite sides.
- `look.disc.at` is where the sun is seen; `light.from` is where the shadows come from. Keep them on the same side, the light a little higher.

## Measured
RTX 4050 laptop, 1920x1080, hidden Chrome, lower quartile of 24 rounds (2026-12-27): sky, sea and everything drifting together 0.2-0.7 ms of a 9-12 ms frame. The fog chunk was not measured on its own.

## Gotchas
- The sea takes foam from the slope of its bed, not only its depth: a lagoon that is shallow everywhere would turn white.
- Whatever fades with the sunrise has `day: 'only'` or `'never'`; things added later (shafts) need `set()` again, or morning light shows at night.
- A picture taken right after moving the camera shows the drift of the frame before: draw twice.
