---
title: Island level
type: concept
summary: The main test map: a jungle island composed from environment kits, with a temple, camp, masonry yard and forest joined by footpaths.
tags: [world, level]
code: [src/world/island.js, src/world/island, src/world/Scenery.js]
tests: [tests/island.mjs]
related: [../reference/chola-galley.md, ../pipelines/environment-kits.md, ../reference/environment-models.md, ../runbooks/change-the-island.md]
status: current
confidence: verified
updated: 2026-12-27
---

Other islands: `src/world/levels/` (one file each; positions by `axis.js` `at(inland, right)`; `terrain.js` `land(spec)` makes the ground), see [campaign](campaign.md).

TL;DR: `src/world/island.js` sets up light, fog, terrain and sea, then composes its parts through `Scenery`. Levels only say what stands where; models come from the [environment kits](../pipelines/environment-kits.md).

## How it works
| part | file | what it is |
|---|---|---|
| terrain | `island/terrain.js` | `groundHeight` (mesh, physics and placement share it), `PATHS`, and the levelled sites `TEMPLE`, `CAMP`, `YARD` |
| temple | `island/temple.js` | processional way, stepped terrace, roofless corbelled shrine, tumbled precinct |
| yard | `island/yard.js` | salvaged blocks stacked to useful heights: the movement test course |
| camp | `island/camp.js` | hide tents round a hearth, stores on a deck, palisade on the west side |
| jungle | `island/jungle.js` | seeded scatter; big trees claim ground first and bring their own undergrowth, so growth forms groups with open lanes |
| landing | `island/landing.js` | the hero's [ship](../reference/chola-galley.md), run onto the sand at the eastern beach where the player arrives, and its boarding plank; `berth` keeps the shore scatter out |

- `Scenery.place(id, x, z, opts)` puts a `kit/model` on the ground; `Scenery.at(x, z, yaw, base)` gives a local frame for building structures.
- `Scenery.build` makes one `InstancedMesh` per model part and adds each placement's [colliders](physics-broadphase.md).
- The sun's shadow camera follows the local player, snapped to whole texels.
- `island(game)` is async: `main.js` awaits it before spawning the player.

## Yard heights (from flat ground)
| step | jump block | ledge | vault wall | tall mantle |
|---|---|---|---|---|
| 0.2 m | 0.48 m | 0.96 m | 1.0 m | 1.8 m |

## Invariants
- Everything on the ground goes through `groundHeight`; never hard-code a height outside a local frame.
- `PATHS` stay walkable. The jungle scatter avoids them, but the hand-placed temple, camp and yard do not, so check those with the test.
- The temple terrace's earth core is a separate box, added in `island.js` and repeated in the test.

## Where to change it
Layout: the part files. Mood: light and fog in `island.js`. After any move, run the [island change runbook](../runbooks/change-the-island.md).

## Measured (2026-12-21)
About 530 colliders, 0.3–0.4 ms per physics step, 220–255 draw calls and about 0.9 M triangles per frame including shadow and outline passes. Measured in a software-rendered browser, so there is no real GPU frame rate yet. Each model's instances are one mesh, so nothing off-screen is culled per instance; that is the first thing to try if it runs slowly.
