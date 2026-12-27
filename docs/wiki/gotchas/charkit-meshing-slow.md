---
title: Charkit meshing is very slow
type: gotcha
summary: Many small numpy calls make BLAS threads fight; use one BLAS thread and forked workers.
tags: [charkit, performance]
code: [tools/charkit/mesh_character.py, tools/charkit/sdf.py, tools/charkit/anatomy.py]
related: [../reference/charkit-creature-parts.md]
status: current
confidence: verified
updated: 2026-12-21
---

## Symptom

A detailed body takes over 10 minutes to mesh with every core busy.

## Cause

numpy's BLAS starts many threads for tiny arrays, and they contend. Detail layers were also evaluated everywhere rather than near their own strokes.

## Fix

`mesh_character.py` and `lab.py` set one BLAS thread before importing numpy and split evaluation over forked processes (`CHARKIT_JOBS`, default up to 12). `anatomy.near_box` culls each stroke to its neighbourhood. The full islander then meshed in 3 min 22 s. New detail layers need the same culling. For shape checks, `--lo-only` skips the fine bake source.

## Guard

None. Parallel and single-process output were compared once on the Chola's hair and were identical.

## Found

2026-12-21, building the islander.
