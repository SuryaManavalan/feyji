---
title: Environment rendering and wind
type: concept
summary: How kit models are drawn: shared toon material per kit, fogged ink outlines, one alpha-cut leaf material per sprite atlas (sway, gusts, light through leaves), glow, the painted ground.
tags: [render, world]
code: [src/render/envkit.js, src/render/look.js, src/world/Scenery.js, src/world/island/ground.js, tools/charkit/env/leafart_flora.py]
related: [../pipelines/environment-kits.md, island-level.md]
status: current
confidence: verified
updated: 2026-12-27
---

TL;DR: `src/render/envkit.js` turns a kit GLB into instanceable parts: solid, its outline, and leaves.

## How it works
- `loadKit(name)` loads `public/models/env/<name>.glb` and `.json` once and maps nodes to models. Node `<model>` is solid; `<model>__leaf` is foliage.
- **Solid**: one toon material per kit (every model shares the atlas), plus the ink outline from `look.js`.
- **Leaves**: one material per sprite atlas, found by the material's name in the GLB: `M_foliage` (the first kits) or `M_flora` (the islands' own growth; a kit asks for it with `leaf_atlas='flora'`). All kits of one atlas share it. Alpha-cut, double-sided, lit by the crown's outward normals whichever side of the card is seen.
- **Wind**: the baked vertex attribute `_sway` weights a sine offset in the vertex shader; its phase follows the instance's position. `WindSystem` advances `wind.uTime`; `wind.uWind` is the strength. Gusts cross the island as slow fronts and leaves flutter in them; every instance has its own tint, and the sun shines through leaves seen against it.
- **Glow**: clear teal texels light themselves and breathe (`shine` in `envkit.js`); solids need `glow` in the kit's style.
- **Ground**: `island/ground.js` paints six pixel layers in the biome's colours (undergrowth, path, litter, sand, rock, bed) into one array texture; `terrain.js` gives each vertex its weights (`_ga`, `_gb`), and the vertex colour is only the broad tone.

## Invariants
- Environment outlines pass `fog: true` to `outlineFor`. Characters keep the default (`false`). Without it, distant trees fade into the haze and leave black scribbles.
- The ground stays a MeshStandardMaterial: the dread's morph patches that kind.
- A kit that should bend in the dread must match the `LEANS` pattern in `envkit.js` (`trees`, `plants`, `flora_*`).
- Textures stay nearest-filtered ([art direction](../reference/art-direction.md)).

## Where to change it
Outline width and toon steps: `STYLE` in the kit's spec. Sway amount: the `sway` arguments of `Cards` in the spec.
