---
title: Destructible scenery
type: concept
summary: One energy model for blows, shots and falling weight; materials decide what bounces off, models come apart into measured pieces that are rigid bodies.
tags: [physics, combat, weapon, world, performance]
code: [src/gameplay/systems/DestructionSystem.js, src/content/materials.js, src/content/destructibles.js, src/world/destruction/fracture.js, src/render/DestructionView.js, src/physics/RigidBody.js, src/physics/RigidSolver.js, tools/pieces/build.mjs, src/world/Scenery.js, src/content/items.js]
tests: [tests/destruction.mjs]
related: [dragging-and-building.md, physics-broadphase.md, island-level.md, ../reference/environment-models.md, ../reference/rock-weapon.md, ../gotchas/broken-things-stand-cracked.md]
status: current
confidence: verified
updated: 2026-12-22
---

TL;DR: a blow is energy, `E = 1/2 m v^2` (item `impact`) x how the material takes a cut / point / hammer. Under the material's `threshold` it bounces off forever, so the right tool is required, not just faster. Above it, it comes off `strength x sqrt(volume)`.

## What breaks what (blows, from `npm run test:destruction`)
| | needs | axe | maul | mace | sword | fists |
|---|---|---|---|---|---|---|
| tree (`tree_a`) | axe | 5 | - | - | 14 | - |
| giant tree | axe | 18 | - | | | |
| stone block / wall | mace or maul | - | 4 / 16 | 8 / 33 | - | - |
| boulder | maul | - | 14 | - | | |
| palisade | any real weapon | 4 | | 6 | | - |
| tent | a blade | 3 | | | 6 | - |
| jar | anything | | | 1 | | 2 |

Fixed: cliffs, karst, the fig trees, hearth, cook pit, pebbles, litter, creeper.

## Flow
1. `attack.strike` (melee segment), `projectile.hit` and `physics.impacts` (hard rigid contacts) all end in `DestructionSystem.damage(thing, {energy, kinds, point, dir, push})`. New sources of damage call that.
2. `how` in `destructibles.js`: `shatter` into pieces, `fell` (stump stays, trunk swings on a hinge away from the blow, then can be cut into logs), `clear` (undergrowth), `fixed`.
3. Pieces come from `public/models/env/pieces.json`: loose parts (a wall's stones) grouped, or a solid cut into cells. The view cuts the same shapes out of the mesh with the same `fracture.js`.
4. What stood on it: a placement whose feet touched the lost one and whose centre of mass is no longer held on all sides (`stands`) is released as a whole rigid body. Cascades run through `watch`.
5. Falling things do damage with their own energy x the material's `hard`; `bedded` floors ignore rubble. Bodies faster than 2 m/s hurt characters (`crush`).
6. Rubble fades after 14-45 s; at most 48 bodies (`LIMIT`).

## Rigid bodies
- Boxes touching the world by sample spheres through each collider's `contact()`, so every collider type works. Long bodies also test the static shape's edges (`straddle`), or a trunk's sparse samples pass either side of a fence.
- Their boxes are ordinary colliders (`collider.body`), so characters stand on them and rays hit them.
- Cost, headless on the island: about 0.5-1 ms a step while a building comes down, nothing once asleep. The heightfield answers bodies from a cached 25 cm grid (`contactBody`): the exact procedural height was most of the time.
- Sample radius must stay small (2 cm): rounder corners push stacked blocks apart sideways.

## Changing it
- After rebuilding a kit: `npm run pieces` (the test fails if it is stale).
- New model: a rule in `destructibles.js`. New weapon: `impact` in `items.js`.

## Not done
Two-handed swings for axe and maul (they use the mace's clips), sounds, broken state saved between sessions, pickups from what breaks.
