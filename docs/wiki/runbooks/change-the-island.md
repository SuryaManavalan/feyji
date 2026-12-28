---
title: Change the island layout
type: runbook
summary: Move or add things on the test map without blocking paths or breaking the movement course.
tags: [world, level]
code: [src/world/island, src/world/Scenery.js]
tests: [tests/island.mjs]
related: [../concepts/island-level.md, add-an-environment-model.md]
status: current
confidence: verified
updated: 2026-12-27
---

TL;DR: edit `src/world/island/<part>.js`, run `npm run test:island`, then look at it.

## Preconditions
All six kits are built in `public/models/env/`.

## Steps
1. Edit the part. Inside a site use the local frame's `put(id, x, z, { y, yaw, scale, tilt, onGround })`; `onGround` follows the terrain, otherwise `y` is above the site's base.
2. To stack, set `y` to the height of what is below (a `ruins/block` is 0.48 m, a `block_cube` is stacked at 0.655 m).
3. Avoid even spacing and right angles: vary yaw by a few degrees, group things, leave lanes.
4. `npm run test:island` (about 15 s).

## What grows
`src/world/island/biomes.js` is data: per biome its kits, ground colours, litter and `stands` (what, in which zone, how many, in groups or rows). `jungle.js` plants it. An island names its biome in its land spec (`biome: 'third'`; without one it is `island`), which also decides which kits load. In a biome `~name` means the island's own kit. Planting keeps off paths, camps, the landing and everything in `content/collectibles.js`.

## Verify
The test drives the real character controller and checks: every model id exists, spawn is clear, each footpath walks both ways, the temple stairs and arch need no jump, the yard heights, camp entry, and that 40 roaming walks never wedge or go under the ground.

## If it fails
- `path N walks out`: the message gives the position where the walker stopped. Something solid is within about a metre of it; move that or bend `PATHS` in `terrain.js`. On 2026-12-21 this caught a tent on the beach path, hide racks across the camp entrance and the yard path running into the block stacks.
- A yard height is off: the probe may have hit a gap between blocks; check the probe point before moving blocks.
