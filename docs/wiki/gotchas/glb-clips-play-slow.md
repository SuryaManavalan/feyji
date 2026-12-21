---
title: GLB clips play 25% slow / out of sync with the sim
type: gotcha
summary: Blender scene at 24 fps while clips are keyed at 30: the glTF exporter wrote every clip 1.25x long.
tags: [animation, pipeline]
code: [tools/blender/stages/export.py, tests/assets.mjs]
status: current
confidence: verified
updated: 2026-12-21
---

## Symptom
Animations feel sluggish; strikes land ~1/4 of the way behind the simulation hit; root motion and anim disagree.

## Cause
The bake keys frames for 30 fps (`anim.DEFAULTS['fps']`); the scene in `rigged.blend` was 24 fps; the glTF exporter converts frame → seconds at the scene rate. Meta durations (used by the sim) were right, the GLB wrong.

## Fix
`stage_export` sets `scene.render.fps = anim.DEFAULTS['fps']` before exporting.

## Guard
`tests/assets.mjs`: every GLB clip span must equal its meta duration.

## Found
2026-12-21, strike-aim audit (sword hit pose 25% early).
