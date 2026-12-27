---
title: Body skin pulled by spring bones
type: gotcha
summary: Hair, flap and scabbard bones took heat weights on the body, so the chest bulged and folded when posed.
tags: [rig, skinning, pipeline]
code: [tools/blender/lib/rig.py]
related: [../reference/cannibal-islander.md, eyes-drift-from-lids.md]
status: current
confidence: verified
updated: 2026-12-21
---

## Symptom

The chest looks like a shelf or bust in a hunched pose but fine in the rest pose. Up to 68% of a chest vertex's weight was on `HairR`.

## Cause

Blender's heat weighting uses every deforming bone. Spring bones for hair hang in front of the chest, so they won the nearby skin.

## Fix

`skin_robust` passes every bone that isn't part of the humanoid layout to `skin_auto(exclude=...)`. Dangles now move only the pieces listed in their `Dangle`.

## Guard

None yet. This applies to every character at its next `rig` stage. The Chola warrior had not been re-rigged with it as of 2026-12-21, so check its skinning after the next rebuild.

## Found

2026-12-21, building the islander.
