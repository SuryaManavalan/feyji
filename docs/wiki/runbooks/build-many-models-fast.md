---
title: Build many models and look at them quickly
type: runbook
summary: The shared build queue, pictures on the real graphics card, what made sculpting faster, and how a bake can come out black.
tags: [pipeline, tooling, performance]
code: [tools/queue.sh, tools/audit/gpu.mjs, tools/audit/shot.mjs, tools/charkit/mesh_env.py, tools/charkit/env/shapes.py, tools/blender/run.sh, tools/blender/lib/shade.py]
related: [add-an-environment-model.md, ../pipelines/environment-kits.md, ../concepts/environment-rendering.md]
status: current
confidence: verified
updated: 2026-12-27
---

TL;DR: `tools/queue.sh npm run env -- <kit> all` for every heavy job when several people build at once; `npm run shot -- <island> out.jpg x,z,h,lx,lz,lh` to look.

## Building
- `tools/queue.sh <command>` runs builds first come, first served (5 at a time; pictures 3). `PRIO=1` goes to the front. Never rename its tickets in
  `/tmp/feyji-queue`: a job finds its place by its own file name.
- `mesh:env` sculpts each model in its own process. `Members.sdf` skips parts that are far away (up to 3.6 times faster, same result).
- Bakes use the graphics card (16 s against 81 s on the processor). Sculpt and bake only the models that changed.
- Run `npm run pieces` once, after the last bake: until then a new model breaks and weighs like its fallback.

## Pictures
- `tools/audit/gpu.mjs` opens pages in a hidden Windows Chrome on the graphics card (20-40 s a sheet; WSL's own browser took about 10 minutes). At most 4 at once: Windows
  runs out of memory before the card does. Its page server (port 5299) and Chrome (port 9377) stay open: stop them when done.
- Frame times measured while Blender bakes mean nothing: the card is shared (26-30 ms then, 16.7 ms when quiet).

## Gotcha: black models
Several Blenders at once can lose each other's tile files; the bake comes out black and Blender still ends without an error. Tiling is off in
`shade.py`, and `run.sh` fails when the log says `Error opening tile file`.
