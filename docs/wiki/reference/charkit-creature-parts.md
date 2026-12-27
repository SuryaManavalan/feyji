---
title: Charkit creature parts
type: reference
summary: Reusable parameters and modules for bony bodies, long hair, torn cloth and diseased skin, added for the islander.
tags: [charkit, pipeline]
code: [tools/charkit/humanoid.py, tools/charkit/anatomy.py, tools/charkit/hair.py, tools/charkit/rags.py, tools/charkit/paint.py, tools/charkit/spec.py]
related: [cannibal-islander.md, ../gotchas/charkit-strokes-stick-out.md, ../gotchas/eyes-drift-from-lids.md, ../gotchas/charkit-meshing-slow.md]
status: current
confidence: verified
updated: 2026-12-21
---

Everything here is generic and set from a `spec.py`. The [cannibal islander](cannibal-islander.md) spec uses all of it and is the worked example. The module list is in `tools/README.md`.

| Part | What it gives |
|---|---|
| `Humanoid(head_size, finger_length, phalanges, knuckles, pecs, upper_chest)` | proportions beyond the human range; `upper_chest` fills the step between ribs and collar on hunched backs |
| `Humanoid(details=(...))` | bony layers from `anatomy.py`: `ribs(count)`, `sternum`, `spine_beads(count)`, `scapulae`, `collarbones(horn)`, `joint_knobs(extra)`, `tendons`, `hollows(belly, flank)` |
| `hair.long_hair(body, locks)` | flat ribbon locks from a centre part, draped off the body |
| `rags.skirt_volume`, `rags.ragged_cloth` | torn wraps and flaps: hem heights by angle, teeth, holes |
| `Paint.patches`, `Paint.lesion` | blotchy pigment, sores |
| `Piece.anchor` | pulls skin weights toward one bone over a height range |

## Invariants

- New detail layers must cull to their own neighbourhood, or [meshing becomes very slow](../gotchas/charkit-meshing-slow.md).
- Defaults must leave existing characters unchanged. After these additions the Chola's body and hair SDFs were sampled at 60,000 points against the earlier code: maximum difference 0.0. No repo test guards this yet.
- Hair must be flat ribbons: round locks read as dreadlocks.
