---
title: Clip spec options
type: reference
summary: Every key a clip dict in clips.py understands, what it does, and an example.
tags: [pipeline, animation]
code: [tools/blender/lib/anim/clips.py, tools/blender/lib/anim/bake.py]
related: [../pipelines/anim-clip-pipeline.md]
status: current
confidence: verified
updated: 2026-12-21
---

| key | values | effect |
|---|---|---|
| `source` | file stem in `assets/anims/src` | the source GLB |
| `trim` | `(t0, t1)` s | window of the source to use |
| `reverse` | bool | sample backwards (avoid for momentum moves: [gotcha](../gotchas/reversed-clip-reads-as-reversed.md)) |
| `speed` | float | playback speed (shortens `seconds`) |
| `ground` | `'offset'`, `'always'` | keep feet on the ground by offset / per frame |
| `oneshot` | bool | not a loop (no closing key, no drift removal) |
| `root_motion` | `True`, `'xyz'` | extract pelvis travel x/z (+y) into `meta.root_motion` |
| `root_yaw` | bool | extract pelvis turn into a yaw track (turn-in-place) |
| `track` | bool | the clip carries a prop: our hand follows its axis; default `hit` = hand-speed peak |
| `hit` | `'front'` | with `track`: hit where the blade tip is furthest forward |
| `blade` | m (0.6) | tip distance along the prop for `hit='front'` |
| `reach` | `'hand_r'`, `'hand_l'`, `'Head'` | hit where that bone is furthest forward (punches, bites); fist contact |
| `upper` | bool | play on the upper body only (legs keep their stance); contact shifted to idle hips |
| `set` | `'walk'`, `'run'`, `'crouch'` | locomotion set membership |
| `damp` | `{bone: k}` | scale a bone's motion (calmer arms while carrying) |

Examples: `CLIP_SLASH`, `CLIP_BACKSLASH`, `CLIP_JAB_L` in `clips.py`.
