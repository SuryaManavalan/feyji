---
title: Eyes drift from the eyelids
type: gotcha
summary: Rigid eyeballs separate from a softly skinned head piece; anchor the face to the Head bone.
tags: [rig, face]
code: [tools/blender/lib/rig.py, tools/charkit/spec.py, assets/characters/cannibal_islander/spec.py]
related: [body-skin-pulled-by-spring-bones.md, ../reference/charkit-creature-parts.md]
status: current
confidence: verified
updated: 2026-12-21
---

## Symptom

Eyeballs poke out of, or slide away from, the lids when the neck bends. It is worst in strongly hunched clips.

## Cause

The eyes are rigid to `Head`, while the face shares its weights with `Neck`. A second cause looks the same in the rest pose: `eye_open` too large, or too few triangles around the eyes for the lids to survive decimation.

## Fix

Set `anchor=('Head', 0, 1, z0, z1)` on the head piece so the face is fully on `Head` and eases to normal weights below the chin. For the rest-pose version, lower `eye_open` and raise the `eye_box()` budget in `keep_regions`.

## Guard

None yet. Check a close-up in both the rest pose and a bent clip.

## Found

2026-12-21, building the islander.
