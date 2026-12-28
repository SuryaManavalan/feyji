---
title: Static colliders and the broadphase
type: concept
summary: Collider types used by the level, the contract they share, and the grid and bounding spheres that keep a thousand of them cheap.
tags: [physics, performance]
code: [src/physics/PhysicsWorld.js, src/physics/colliders, src/physics/index.js]
tests: [tests/island.mjs, tests/movement-combos.mjs]
related: [destruction.md, ../gotchas/stuck-falling-on-scenery.md, island-level.md, ../pipelines/environment-kits.md]
status: current
confidence: verified
updated: 2026-12-27
---

TL;DR: `PhysicsWorld` keeps static colliders in a grid of 4 m squares; a ray asks only the squares it crosses, then bounding spheres, then shapes. The king's island has 1044.

## How it works
- Contract (documented in `HullCollider.js`): `contact(p, r, out)` returns depth and normal; `raycast` and `raycastDown` fill a hit.
- A collider may carry `center` and `bound` (radius). `nearSphere`, `nearRay` and `nearColumn` in `PhysicsWorld.js` use them; a collider without `bound` is always tested (the heightfield).

| collider | used for |
|---|---|
| `HeightfieldCollider` | terrain |
| `BoxCollider` | blocks, walls, decks, planks |
| `CylinderCollider` | trunks, columns, jars |
| `HullCollider` | rocks: a convex solid made of planes, measured from the mesh by `hull_col()` |
| `SphereCollider` | small round things |

## Invariants
- `bound` must enclose the whole shape. Too small and players walk through it.
- `raycastDown` must be exact: an airborne character lands only within 2 cm of the ground it reports ([gotcha](../gotchas/stuck-falling-on-scenery.md)).
- `center` and `bound` are fixed at construction. Only a rigid body's colliders may move (the grid keeps them in a list that is always asked); to move a static one, remove and add it.

## Where to change it
New shape: a file in `src/physics/colliders/`, an export in `src/physics/index.js`, a case in `collider()` in `Scenery.js`, and a `*_col` helper in `tools/charkit/env/kit.py`.

## One gathering per character step
A character's step asks the world some forty times (ground rays, spheres, a lifted retry). `CharacterController.fixedUpdate` gathers the colliders near it
once (`PhysicsWorld.near`, same order as the full list) and those queries use `world.local`. Fourteen walkers on the king's island (1044 colliders): 16.1 -> 3.5 ms a
step, with final positions equal to six decimals. `groundHeight` in `island/terrain.js` reads a 25 cm grid filled as it is asked for (about 15 us -> under 1 us); it differs from
`exactHeight` by more than 3 cm only on cliff walls.

## The grid
`Grid` in `PhysicsWorld.js`: 40,000 random rays per island gave the same hits as the full loop on king, second, third and night, at 17-29 -> about 3 us a ray and 10-17 -> under 1 us
straight down. `add` and `remove` keep it; if somebody replaces `colliders` by hand it is built anew.
