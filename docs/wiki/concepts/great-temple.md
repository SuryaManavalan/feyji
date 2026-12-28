---
title: The great temple (king's island)
type: concept
summary: How the Angkor-like temple is built from two kits and laid out, which measurements the fight, the drag and the finale depend on.
tags: [world, pipeline, art]
code: [src/world/temples/king.js, src/world/levels/king.js, assets/environment/angkor/spec.py, assets/environment/angkor_high/spec.py, tools/charkit/env/khmer.py]
tests: [tests/islands.mjs]
related: [../pipelines/environment-kits.md, dragging-and-building.md, island-level.md]
status: current
confidence: verified
updated: 2026-12-27
---

TL;DR: one spec (`assets/environment/angkor/spec.py`) makes two kits: `angkor` (what is touched) and `angkor_high` (towers, gates, corner pavilions), each with its own atlas so that near stones keep their texels. `temples/king.js` places about 260 modules.

## Building in `khmer.py`
- `Parts` is `Members` for dressed stone: extruded profiles, redented lofts, turned pieces, antefixes, pediments. Each part has an SDF and a low mesh, so buildings bake without decimation. `Parts(fold=True)` is evaluated in one eighth and mirrored: a tower with 100 antefixes costs what 13 do.
- `exposed()` drops triangles buried inside the building.
- Carving is relief functions over the whole (`band`, `tiles`, `dancer_relief`, `ashlar` joints); `ashlar().tone` gives each stone its tone in the paint.

## Measurements others depend on (temple's own metres, +z inland; origin 88 m inland)
- Shrine terrace top 1.0 (`TOP`), its seat at z 0.6: 2.5 m clear on every side, 25 m clear along the approach (the finale's camera).
- Terraces at 3.6 and 7.2; all stairs are walkable (steep ones are 47 degree ramps to the controller, whose limit is 50).
- The second gate stands at 42 m inland behind a moat with a causeway; whoever falls in walks out by the sea to the beach.
- What closes the gates is `camp/palisade`: `tests/islands.mjs` breaks it by that name.
- Overlapping modules are lifted 4 to 12 mm in turn, or their coplanar faces flicker.

## Verify
`node tests/islands.mjs king`, then `./shot king` from the landing and the court.

## Traps
- A bridge deck over a cliff's edge blocks the walker: `HeightfieldCollider.contact` pushes sideways out of steep ground even when the feet
  are on a deck above it. Put a gentle earth bank under both ends (`BANKS` in `src/world/temples/king.js`, used as `ramps` of the land; heights are absolute, `lift` included).
- The front stands against the low sun. What makes it readable: dark dirt in the carving, braziers on the terraces, and gold leaf that glows a little by itself
  (kit style `'glow': 'gild'`, told by colour in `src/render/envkit.js`).
