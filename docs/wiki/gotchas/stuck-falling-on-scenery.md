---
title: Character stuck in the fall pose while standing on scenery
type: gotcha
summary: Box tops read up to 2 cm low and wedged/ridge spots had no ray hit, so the controller never landed and the air pose played while standing still.
tags: [physics, movement, animation]
code: [src/physics/CharacterController.js, src/physics/colliders/BoxCollider.js, src/animation/Animator.js]
tests: [tests/movement-combos.mjs]
status: current
confidence: verified
updated: 2026-12-22
---

## Symptom
After jumping onto some objects (the temple arch top, camp A-frames, between two rocks) the character stands still but plays the jump/fall pose.

## Cause
The animator plays the air pose whenever `body.grounded` is false (`Animator.update`). The capsule was held up by collision, but the ground probe never called it landed:
1. `BoxCollider.raycastDown` marched down in 2 cm steps, so it read tops up to 2 cm low. An airborne controller lands only within 2 cm, so on some boxes it never did.
2. Wedged between two steep faces (a crevice between rocks) or balanced on a ridge (thin steep planks), none of the 9 footprint rays hits walkable ground, yet the bottom sphere is held up.

## Fix
- Box ground ray is exact (slab raycast, like `HullCollider`).
- `CharacterController._support`: if the probe fails, lower the bottom sphere 4 cm and sum the normals of everything it touches. If the sum is walkable, the character stands. A single steep face sums to itself, so it still slides off.

## Guard
`tests/movement-combos.mjs` "standing on scenery" cases (box tops + exact box ray, crevice, ridge, single steep face). Each failed on the old code. To sweep a whole level, drop the character on every collider and flag "not grounded and not moving".

## Found
2026-12-22, user report while playtesting the island.
