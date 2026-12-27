---
title: Add an environment model
type: runbook
summary: From one line in a kit spec to a prop standing on the island.
tags: [pipeline, world]
code: [assets/environment, tools/charkit/mesh_env.py, tools/blender/build_env.py, tools/blender/sheet_grid.py]
tests: [tests/island.mjs]
related: [../pipelines/environment-kits.md]
status: current
confidence: verified
updated: 2026-12-21
---

TL;DR: add a `Model` to the kit's `spec.py`, mesh only that model, bake the kit, check the sheet, place it.

## Preconditions
- Blender 5.1 reachable by `tools/blender/run.sh`, and `.venv` for charkit.
- The idea fits the [setting](../reference/environment-models.md): early first millennium CE Southeast Asia.

## Steps
1. Add the model to `assets/environment/<kit>/spec.py`, with its colliders. Copy the nearest existing one; choose the low mesh from the [pipeline table](../pipelines/environment-kits.md).
2. Mesh it: `npm run mesh:env -- <kit> <model>`
3. Build: `npm run env -- <kit> all` (minutes; run it in the background). Only colliders or leaves changed? `npm run env -- <kit> export,review` is enough, after `mesh:env -- <kit> --leaves` for leaves.
4. `python3 tools/blender/sheet_grid.py <kit>` and look at `assets/out/<kit>/review/_sheet.png`.
5. Place it in `src/world/island/*.js` ([change the island](change-the-island.md)).

## Verify
- The build log has an `EXPORT ...` line and no `Traceback`. Don't trust the exit code ([gotcha](../gotchas/blender-run-exits-zero.md)).
- The sheet shows no holes, black faces or torn edges.
- `npm run test:island` passes.

## If it fails
- Torn or far over budget: [masonry decimation tears](../gotchas/masonry-decimation-tears.md).
- Solid black: [black baked model](../gotchas/baked-model-is-black.md).
- Missing in game: look for `left out` in the console ([gotcha](../gotchas/level-dark-missing-kit.md)).
- At most two Blender builds at once.
