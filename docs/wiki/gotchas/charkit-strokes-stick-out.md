---
title: Bone strokes stick out as poles
type: gotcha
summary: Projected detail strokes that miss the body stayed in mid-air; they now drop to the nearest surface.
tags: [charkit]
code: [tools/charkit/anatomy.py]
related: [../reference/charkit-creature-parts.md]
status: current
confidence: verified
updated: 2026-12-21
---

## Symptom

Collarbones or shoulder blades appear as rods standing off the torso.

## Cause

Strokes are laid by casting rays onto the body. On narrow or hollowed bodies some rays pass it, and those points stayed at their start position.

## Fix

`anatomy._on` detects missed points and moves them to the nearest surface. Use it for new surface detail.

## Guard

The fallback in `_on`; no test.

## Found

2026-12-21, building the islander.
