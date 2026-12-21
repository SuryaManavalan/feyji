---
title: Procedural bone tweaks accumulate (torso spins)
type: gotcha
summary: three.js' mixer only writes a bone when its sampled value changes, so last frame's procedural adjustment stays and stacks.
tags: [animation, three.js]
code: [src/animation/procedural.js]
status: current
confidence: verified
updated: 2026-12-21
---

## Symptom
The torso slowly rotates further each frame while idle.

## Cause
`PropertyMixer` skips writes of unchanged values; a bone the clip holds still keeps our previous edit as its "clean" pose.

## Fix
`PoseGuard` restores each procedural bone to its clean pose when the mixer did not overwrite it, and commits after post-pose. Every bone `postPose` touches must be in `PROCEDURAL_BONES`.

## Guard
none automated.

## Found
earlier session (commit 630af27).
