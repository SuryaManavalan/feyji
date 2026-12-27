---
title: Environment rendering and wind
type: concept
summary: How kit models are drawn: shared toon material per kit, fogged ink outlines, one shared alpha-cut leaf material that sways.
tags: [render, world]
code: [src/render/envkit.js, src/render/look.js, src/world/Scenery.js]
related: [../pipelines/environment-kits.md, island-level.md]
status: current
confidence: verified
updated: 2026-12-21
---

TL;DR: `src/render/envkit.js` turns a kit GLB into instanceable parts: solid, its outline, and leaves.

## How it works
- `loadKit(name)` loads `public/models/env/<name>.glb` and `.json` once and maps nodes to models. Node `<model>` is solid; `<model>__leaf` is foliage.
- **Solid**: one toon material per kit (every model shares the atlas), plus the ink outline from `look.js`.
- **Leaves**: one material for all kits, because every kit embeds the same sprite atlas. Alpha-cut, double-sided, lit by the crown's outward normals whichever side of the card is seen.
- **Wind**: the baked vertex attribute `_sway` weights a sine offset in the vertex shader; its phase follows the instance's position. `WindSystem` advances `wind.uTime`; `wind.uWind` is the strength.

## Invariants
- Environment outlines pass `fog: true` to `outlineFor`. Characters keep the default (`false`). Without it, distant trees fade into the haze and leave black scribbles.
- Textures stay nearest-filtered ([art direction](../reference/art-direction.md)).

## Where to change it
Outline width and toon steps: `STYLE` in the kit's spec. Sway amount: the `sway` arguments of `Cards` in the spec.
