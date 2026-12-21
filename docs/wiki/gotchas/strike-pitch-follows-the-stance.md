---
title: Strike pitch must rotate through the real spine joints
type: gotcha
summary: Solving pitch about one fixed pivot is off by 5–10° for strikes in deep stances, where the spine joints sit much lower.
tags: [combat, animation]
code: [src/gameplay/combat/aim.js, src/animation/procedural.js, tools/blender/stages/export.py]
status: current
confidence: verified
updated: 2026-12-21
---

## Symptom
Sword/mace strikes missed by a constant ~7° at every look pitch; fists/spear (upright) were fine.

## Cause
(1) pitch was spread over Spine..Neck so the arms got only 3/4 of it; (2) the sword lunge has its spine joints at 0.73–0.96 m, not the rest pose's 0.87–1.11 m.

## Fix
Strike pitch goes only to Spine/Spine1/Spine2 (1/3 each); the export writes those joints per contact; `pitchLocal` rotates through them; the solve bisects.

## Guard
strike audit (per-pitch rows).

## Found
2026-12-21.
