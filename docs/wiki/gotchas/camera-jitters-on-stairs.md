---
title: Camera jitters walking up stairs
type: gotcha
summary: Step-up raises the feet a whole stair in one frame and the camera pivot followed exactly; now a capped, critically damped vertical follow.
tags: [camera, movement]
code: [src/camera/ThirdPersonCamera.js, src/camera/profiles.js, src/physics/CharacterController.js]
status: current
confidence: verified
updated: 2026-12-22
---

## Symptom
Walking (not jumping) up the temple stairs, the camera shakes up and down.

## Cause
`CharacterController._stepMove` lifts the capsule a full step (up to `stepHeight`, 0.2 m on the temple) in one fixed step. The camera pivot sat exactly on the interpolated feet. Measured peak camera vertical acceleration: 720 m/s². Boom collision was not involved: the boom stayed 2.29–2.35 m.

## Fix
`ThirdPersonCamera.update` follows height with a critically damped spring (SmoothDamp), `CAMERA.lagY` 0.12 s, capped at `maxLagY` 0.35 m so jumps and falls stay tight. Measured peak: 26 m/s².

## Guard
None automated. To measure, step the temple-stairs walk from `tests/island.mjs` and feed `ThirdPersonCamera.update` the body position each step.

## Found
2026-12-22, user report.
