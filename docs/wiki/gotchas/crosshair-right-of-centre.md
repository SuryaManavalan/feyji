---
title: The crosshair is not straight ahead of the character
type: gotcha
summary: Over-the-right-shoulder camera: the screen-centre ray runs ~0.55 m right of the character centre line.
tags: [combat, camera]
code: [src/camera/profiles.js, tests/movement-combos.mjs]
status: current
confidence: verified
updated: 2026-12-21
---

## Symptom
A test put a target straight ahead; strikes (correctly) landed 0.56 m to its right and missed.

## Cause
Camera `right` offset 0.55 m; the aim ray is parallel to the facing, so it never crosses the centre line.

## Fix
Place targets under the crosshair (intersect the camera ray) in tests; strikes yaw slightly right to meet it.

## Guard
test "melee hits the target under the crosshair only".

## Found
2026-12-21.
