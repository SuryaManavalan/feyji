---
title: Character export (GLB + meta)
type: pipeline
summary: What stage_export writes next to each character GLB and which runtime module reads each field.
tags: [pipeline]
code: [tools/blender/stages/export.py, src/animation/MotionData.js, src/render/CharacterModel.js]
tests: [tests/assets.mjs]
related: [anim-clip-pipeline.md]
status: current
confidence: verified
updated: 2026-12-21
---

TL;DR: `public/models/<name>.glb` + `<name>.json`. The JSON is the contract between pipeline and runtime; `tests/assets.mjs` checks it against the GLB.

| meta field | read by | meaning |
|---|---|---|
| `durations` | `MotionData.duration` | clip length (s) at 30 fps; must equal the GLB span |
| `events` | `MotionData.event/eventTime` | phase of `hit`, `takeoff`, `lstep`, `recovered` |
| `root_motion` | `MotionData.root` / `sampleRoot` | phase-keyed x/z(/y/yaw) tracks |
| `contacts` | `MotionData.contact`, `combat/aim.js` | strike contact (`pos`, `dir`, `kind`, `upper`, `spine`, `spine_upper`) |
| `upper_only` | `MotionData.isUpperOnly` | clips played on the upper body only |
| `locomotion`, `speeds` | `locomotion.js` | gait angle/speed per clip |
| `anims`, `oneshots`, `grips`, `sockets`, `loadout` | `CharacterModel`, `spawn.js` | inventory of the asset |

Props (`public/models/props/<name>.json`): `grip`, `socket`, `holster`, `length` (business end along socket +Y in Blender = −Z in three.js: [gotcha](../gotchas/socket-axis-blender-y-is-three-minus-z.md)).

The loader (`CharacterModel.normalizeClip`) shifts clips to start at t=0 (exporters start at frame 1) — see [gotcha](../gotchas/gltf-shared-times-arrays.md) for how not to do that.
