---
title: The simulation times clips from pipeline meta
type: decision
summary: Gameplay (hits, root motion, chaining) reads clip timing from meta JSON, never from the animation runtime; the GLB must match it.
code: [src/animation/MotionData.js, tests/assets.mjs]
status: accepted
updated: 2026-12-21
---

## Context
Gameplay must run headless (tests, future server/co-op) and stay deterministic.

## Options considered
- read durations/events from the loaded AnimationClips (needs three.js + GLB in the sim)
- export facts to meta JSON and treat the GLB as presentation

## Decision
Meta JSON is the contract (`MotionData`). The GLB must agree with it, enforced by `tests/assets.mjs`.

## Consequences
Any pipeline timing bug shows up as sim/presentation drift (it did: 24 vs 30 fps) — hence the asset test.

## Confirmation
`npm run test:assets` passes; strike audit fresh strikes ≈ 2°.
