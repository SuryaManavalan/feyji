---
title: Walls and arches come out torn and over budget
type: gotcha
summary: Decimating a sculpt of many blocks leaves holes and 5x the triangles; build a box per block instead.
tags: [pipeline, charkit]
code: [tools/charkit/env/shapes.py, assets/environment/ruins/spec.py, assets/environment/camp/spec.py]
related: [../pipelines/environment-kits.md]
status: current
confidence: verified
updated: 2026-12-21
---

## Symptom
Walls, arches, steps and paving have holes and crumpled faces, and ignore their budget (a wall had 3551 tris against 700). Jars tore in the same way at the mouth.

## Cause
Likely the joints (about 8 mm) being narrower than the sculpt voxel (18 mm): blocks fuse in places and seal voids between them, which decimation cannot simplify. For jars, the wall is only about a voxel thick.

## Fix
Give the piece a hand-built low mesh and bake the sculpt onto it: `Members.low_blocks()` for masonry (one box per block, buried faces dropped), `shapes.lathe()` for turned pottery. Set `crisp=False` so edges come from the normal map, and a longer `ray` where chunks are missing. The wall is now 450 tris including its leaves.

## Guard
None automatic: compare tris on the contact sheet with the budget.

## Found
2026-12-21, building the ruins and camp kits.
