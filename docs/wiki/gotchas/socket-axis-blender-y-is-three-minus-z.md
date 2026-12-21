---
title: A prop's axis: Blender +Y is three.js -Z
type: gotcha
summary: glTF Y-up conversion turns an empty/prop local +Y into local -Z; reading socket column 1 in three.js gives the wrong axis.
tags: [pipeline, three.js]
code: [tools/blender/stages/export.py, tools/audit/harness.mjs]
status: current
confidence: verified
updated: 2026-12-21
---

## Symptom
A probe of the spear tip was 22° off while the spear visibly pointed at the crosshair.

## Cause
Blender (Z up) → glTF (Y up) maps local axes (x, y, z) → (x, z, -y) for every node, so props and sockets stay consistent with each other but socket +Y is -Z at runtime.

## Fix
Measure the business end from the prop geometry (farthest vertex from the grip, in socket space) or use -Z. Pipeline-side directions are exported already converted (`_three`).

## Guard
none.

## Found
2026-12-21.
