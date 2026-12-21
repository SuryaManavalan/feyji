---
title: Real-time browser probes miss fast swings
type: gotcha
summary: Software-rendered headless pages run ~12–20 fps; a sword cut crosses the screen in ~50 ms.
tags: [testing]
code: [tools/audit/harness.mjs]
status: current
confidence: verified
updated: 2026-12-21
---

## Symptom
Strike measurements varied 3°–27° between runs of the same strike.

## Cause
Samples land 50–80 ms apart; the frame "at the hit" is up to a frame late and interpolating across a fast arc cuts the corner.

## Fix
Stop the game loop and step it by hand at exactly 60 Hz (`harness.openGame` → `h.step()`); interpolate to the exact hit time between bracketing steps.

## Guard
all tools/audit scripts use the harness.

## Found
2026-12-21.
