---
title: Shifting glTF clip times corrupts them
type: gotcha
summary: GLTFLoader shares one times array between tracks of the same sampler input; shifting per track shifts it many times.
tags: [animation, three.js]
code: [src/render/CharacterModel.js]
status: current
confidence: verified
updated: 2026-12-21
---

## Symptom
After "normalizing" clips to start at 0, every clip had duration 0 and negative key times; no overlay played.

## Cause
`KeyframeTrack.shift` mutates `times` in place, and GLTFLoader reuses the same Float32Array for every channel sampled from one accessor.

## Fix
`normalizeClip` shifts each unique `times` array once (a `Set` of arrays already shifted).

## Guard
none automated in the browser; `tests/assets.mjs` checks the offset is at most a frame and uniform.

## Found
2026-12-21.
