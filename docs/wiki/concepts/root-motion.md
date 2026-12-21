---
title: Root motion
type: concept
summary: Clips play in place; the pipeline exports root travel/yaw tracks and the simulation applies them, so physics owns position.
tags: [animation, pipeline]
code: [tools/blender/lib/anim/clips.py, src/animation/MotionData.js, src/gameplay/systems/CombatSystem.js, src/physics/PhysicsSystem.js]
related: [../pipelines/anim-clip-pipeline.md]
status: current
confidence: verified
updated: 2026-12-21
---

TL;DR: `root_motion=True` (x/z), `'xyz'` (+y, mantles), `root_yaw=True` (turns) strip the pelvis travel from the clip and export it in `meta.root_motion[clip]` as phase-keyed tracks. `sampleRoot(track, phase)` gives deltas the simulation adds to `mover.rootMotion`.

## Invariants
- The sim samples by phase = t / meta duration; the clip must really last that long ([gotcha](../gotchas/glb-clips-play-slow.md)).
- Attacks apply their lunge only by the share of the legs they own (`attack.lower`); upper-only clips (`upper=True`) have none.
