---
title: Air pose stuck after climbing onto something
type: gotcha
summary: The air pose ends only on a 'land' event; a mantle started mid-jump ends standing without one, so the jump pose stayed on top of pillars.
tags: [animation, movement]
code: [src/animation/Animator.js, src/animation/AnimationSystem.js, src/gameplay/abilities/mantle.js]
status: current
confidence: verified
updated: 2026-12-22
---

## Symptom
Jump at a pillar and climb onto it: on top, the character stands still in the jump pose (arms out, legs tucked). The physics says grounded.

## Cause
`Animator.air.active` is cleared only by `land()` (the `land` event). `mantle.js` ends a climb by setting `body.grounded = true` directly, with no `land`. Jumping into a climb leaves the air state on for good. Headless tests miss it: they run physics, not the animator.

## Fix
- `mantle.start` → `Animator.endAir()` (the climb clip owns the whole body).
- Safety net in `Animator.update`: after takeoff, if grounded for 0.15 s with no landing seen, the air state ends.

## Guard
Browser check only: jump into a mantle with the harness (`tools/audit/harness.mjs`), then read `__local().animator.air.active` once it ends. No automated test yet.

## Found
2026-12-22, user screenshot on a ruins pillar.
