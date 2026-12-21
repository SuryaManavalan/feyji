---
title: Strikes aim at the crosshair by posing the body
type: decision
summary: Yaw the body and pitch the spine (solved from exported contact points) instead of IK on the arm or hit-anywhere-in-an-arc.
code: [src/gameplay/combat/aim.js, src/gameplay/systems/CombatSystem.js]
status: accepted
updated: 2026-12-21
---

## Context
User: the intended point of contact of each weapon should align with the crosshair.

## Options considered
- keep arc/reach hit tests, ignore visuals
- arm IK toward the target (distorts authored swings)
- pose the whole upper body (yaw + spine pitch) from known contact geometry

## Decision
Export per-clip contact geometry at the hit; solve yaw + spine pitch; hit-test the posed strike segment.

## Consequences
Authored swings stay intact; pitch is limited (`maxPitch` 55°) so extreme looks fall short; the solver model must mirror `postPose`.

## Confirmation
`npm run audit:strikes` within limits; headless "strike lands on the crosshair" cases.
