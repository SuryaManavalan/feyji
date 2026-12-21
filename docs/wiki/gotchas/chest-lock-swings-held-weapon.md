---
title: Running: head whips and the spear swings every stride
type: gotcha
summary: The chest lock squares the shoulders by twisting the spine; bones the clip held steady (head, weapon hand) then swing with it.
tags: [animation]
code: [src/animation/procedural.js]
status: current
confidence: verified
updated: 2026-12-21
---

## Symptom
Running armed (worst with the spear): the head looks left/right every step and the spear sweeps ~90°.

## Cause
Run clips counter-rotate head and hold the weapon steady while the shoulders swing; cancelling the shoulder swing at the spine rotates everything above it by the opposite swing.

## Fix
Record `STEADY_BONES` (Head, RightHand) world rotations before the chest lock and set them back after.

## Guard
none automated; `npm run film -- --weapon spear --action run --view behind`.

## Found
2026-12-21 (user report).
