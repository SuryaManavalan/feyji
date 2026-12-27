---
title: Broken things stay standing, only cracked
type: gotcha
summary: Pieces given their bounding boxes as collision shapes overlap from the first step and jam; use boxes of the piece's own volume and let siblings pass through each other briefly.
tags: [physics]
code: [src/gameplay/systems/DestructionSystem.js, src/physics/RigidSolver.js]
tests: [tests/destruction.mjs]
related: [../concepts/destruction.md]
status: current
confidence: verified
updated: 2026-12-22
---

**Symptom.** A boulder or tent reaches 0 hit points, shows its cracks, and stands there.

**Cause.** The bounding boxes of slanted cells overlap a lot. The solver pushes them against each other and friction locks the heap.

**Fix.** `shatter` shrinks each box to the piece's volume, gives the pieces 1-2 m/s apart, and marks them with a `family`: `RigidSolver` ignores contacts inside one family for `APART` (0.35 s). Cloth pieces shrink further (`limp`) and the view flattens them.
