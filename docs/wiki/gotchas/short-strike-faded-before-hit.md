---
title: Short strikes fade out before they land
type: gotcha
summary: With a 0.3 s fade-out, a 0.37 s clip whose hit is at 0.25 s plays at 50% (or 0%) weight at its hit.
tags: [animation, combat]
code: [src/animation/AnimationSystem.js, src/animation/Animator.js]
status: current
confidence: verified
updated: 2026-12-21
---

## Symptom
The backhand looked weak/wrong and missed the crosshair by 10–17°; the overlay env at the hit was 0.5, 0.07, 0.0.

## Cause
Overlay fade-outs end at the clip end; a fade longer than the time after the hit eats the strike. The strike-pitch weight had the same flaw (faded over the clip's last 0.25 s).

## Fix
Strike overlays get `tail = fadeOut - (dur - hitAt - 0.1)`: hold the last pose and fade after the clip. Strike pitch weight is tied to the hit time, not the clip end.

## Guard
strike audit (backhand group).

## Found
2026-12-21.
