---
title: Cloth, flame and the marks of the side goals
type: concept
status: current
confidence: verified
summary: How flags wave, how every fire is drawn in one call, and how a side goal's banner is found from afar.
tags: [rendering, world, art]
code: [src/render/Cloth.js, src/render/Flame.js, src/render/GoalFx.js, src/render/SideView.js, src/render/FireView.js, src/render/KitLights.js, src/content/lights.js, assets/environment/goals, tools/charkit/env/signs.py, tools/audio/goals.py]
tests: [tests/sides.mjs]
related: [campaign.md, environment-rendering.md, ../reference/environment-models.md, ../pipelines/environment-kits.md]
updated: 2026-12-27
---

TL;DR: cloth = a kit model of its own with a socket `pin`; fire = a socket named `hearth`, `lamp`, `torch` or `brazier`, or `flames(scene).add({p, size})`. No code per flag or fire.

## Cloth (`Cloth.js`)
- The kit's cloth is a flat, thin `sheet` with 10+ columns along the way it runs; the pole is another model at the same spot. Socket `pin`: a point on the held edge and the direction the cloth runs. `envkit.js` swaps in the waving materials.
- One function gives the offset; its slope turns the normals and shades the folds. The ink outline and the shadow (`part.depth` -> `customDepthMaterial`) run the same code, else the cloth would shadow itself in stripes.
- Driven by `wind` in `envkit.js`; each instance takes its phase from where it stands.

## Flame (`Flame.js`)
- One instanced draw for every flame of the scene: tongues, sparks and glow on one card, premultiplied, so the flame covers and the glow adds. `k` 0..1: low values are a small red flame, which is what going out looks like.
- Lights stay separate and their number never changes after the start (a new light recompiles every material): `KitLights` makes one per socket, `FireView` one per lamp and one for the hand, `SideView` a single one for whatever goal is under way.
- Lamps of the dark island: `FireView` puts its flame at the socket `wick` of a placed model within 1.5 m of the lamp, else it stands `goals/lamp` there.

## Finding a banner
- 6.6 m of bent bamboo; terns circling and a thin coloured plume above it by day, a lantern and rising sparks on the dark and the king's island. A pennant at the screen's edge within 60 m (`SideHud`), cloth and shells heard within 26 m.
- `banners(id)` (`content/sides.js`) keeps trees away from them; `tests/sides.mjs` checks each can be seen from the island's paths (`tests/lib/banners.mjs`).
