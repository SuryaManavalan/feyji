---
title: Environment kit pipeline
type: pipeline
summary: One spec describes a family of static models that share an atlas: sculpt, low mesh, batched bake, pixel pass, one GLB plus JSON with colliders.
tags: [pipeline, world]
code: [assets/environment, tools/charkit/env, tools/charkit/mesh_env.py, tools/blender/build_env.py, tools/blender/stages/env.py, tools/blender/lib/matlib_env.py, tools/blender/sheet_grid.py]
tests: [tests/island.mjs]
related: [../reference/environment-models.md, ../concepts/environment-rendering.md]
status: current
confidence: verified
updated: 2026-12-21
---

TL;DR: `assets/environment/<kit>/spec.py` -> `npm run mesh:env` -> `npm run env -- <kit> all` -> `public/models/env/<kit>.glb` + `.json` -> `npm run pieces` (how models break). Commands and module list: `tools/README.md`, "Environment kits". To add something, use the [runbook](../runbooks/add-an-environment-model.md).

| stage | code | output |
|---|---|---|
| mesh | `tools/charkit/mesh_env.py` | sculpts, low meshes and leaf cards in `assets/out/<kit>/sdf/` |
| low | `stages/env.py` | decimated or hand-built low meshes, one shared UV atlas |
| bake | `stages/env.py` | colour, normal, roughness and AO from sculpt to low |
| pixel | `stages/pixel.py` | downscale and quantize to the pixel look |
| export | `stages/env.py` | GLB (a node per model) and JSON (style, bounds, tris, colliders) |
| review | `stages/env.py`, `sheet_grid.py` | a render per model and a contact sheet |

## Low meshes: pick the right kind
| shape | low mesh |
|---|---|
| single rock, block, carved piece | decimated from the sculpt to `budget` |
| masonry of many blocks | `Members.low_blocks()` ([why](../gotchas/masonry-decimation-tears.md)) |
| poles, planks | `Members.low()` |
| jars, turned shapes | `shapes.lathe()` |
| hides, cloth | `sheet()`, parametric |

## Invariants
- Model space is metres, Z-up, ground at z = 0, origin at the footprint centre. In game (x, y, z) becomes (x, z, -y).
- Colliders belong to the model in the spec, not to the level.
- Leaf cards skip the bake; they use the sprite atlas drawn in `leafart.py`.
- Pieces with equal ray lengths bake together, spaced far apart. Baking them one by one is much slower: a camp bake was stopped unfinished after 13 minutes, while the trees took about 2 minutes to low, bake and export together.

## Verify
Contact sheet, then `npm run test:island`, then the game.
