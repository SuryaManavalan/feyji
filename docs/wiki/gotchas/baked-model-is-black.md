---
title: One baked model is solid black
type: gotcha
summary: An open low mesh fooled the inside-out check, so its faces were flipped and the bake rays missed the sculpt.
tags: [pipeline, blender]
code: [tools/blender/stages/env.py, tools/charkit/env/shapes.py]
related: [masonry-decimation-tears.md, ../pipelines/environment-kits.md]
status: current
confidence: verified
updated: 2026-12-21
---

## Symptom
One model (the temple arch) is black on the sheet and in game while the rest of its kit is fine.

## Cause
The mesh loader flips faces when the signed volume is negative. `low_blocks()` meshes are open (buried faces are dropped), so that volume means nothing and the arch was flipped.

## Fix
`stages/env.py` flips hand-built low meshes back when the loader reversed them: they are already wound correctly. Rebuild the kit.

## Guard
None automatic: look at the contact sheet.

## Found
2026-12-21, first ruins bake with box low meshes.
