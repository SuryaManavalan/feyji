---
title: Frame rate and lag spikes
type: concept
summary: Which graphics chip really draws the game, how shaders are prepared behind the curtain, what is culled, how sharpness adapts, and how to measure.
tags: [performance, rendering]
code: [src/render/warm.js, src/render/quality.js, src/world/Scenery.js, src/render/Renderer.js, tools/audit/perf.mjs]
tests: [tools/audit/perf.mjs]
related: [physics-broadphase.md, environment-rendering.md, destruction.md, ../runbooks/build-many-models-fast.md]
status: current
confidence: verified
updated: 2026-12-27
---

TL;DR: `npm run perf -- --islands king,night --profile <new number>` plays a scripted fight on the integrated chip and names the cause of each slow frame.

## Which chip
On a laptop with two graphics chips Chrome drew the game on the integrated one; `powerPreference: 'high-performance'` did not change that on the machine measured. Figures from the fast
card say nothing about such a player. `--gpu intel` (default) or `nvidia`.

## Lag spikes: shaders
A shader is built when something is first drawn, and stops the game for up to a second. Chrome keeps built shaders per profile, so only a **fresh** `--profile` shows a first visit.
`warm(game)` builds them behind the start curtain. What makes a second shader out of the same material, and so has to be right while warming:
- the number of lights (views run once first, so fires have made theirs; hidden lights stay hidden),
- drawing into a buffer or to the screen, instanced or not, shadow casting,
- a geometry with or without positions, normals or uv (`shape()`: strips that are empty until used).
`perf.mjs` lists each shader compiled while playing and which part of its key differs from the nearest known one.

## Fewer triangles
`cells()` in `Scenery.js` splits the instances of a model by 24 m squares, so what is behind the camera or outside the shadow box is skipped. One placement can live in any of these
meshes: go through `scenery.redraw(placement, matrix)`, never `instance index`.

## Sharpness that keeps up
`Sharpness` in `quality.js` times the graphics chip and lowers the resolution (never below 1 pixel per CSS pixel, never above the preset). A change of size itself costs 65-85 ms, so it
jumps to the size that fits, waits long before going back up, and remembers. Off for automated browsers; `--sharp` turns it on in `perf`.

## Measured (integrated chip, 1800x1050, medium, first visit)
| island | worst frame before | after | triangles before | after |
|---|---|---|---|---|
| king | 615-1144 ms | 55-71 ms | 1.66 M | 1.1 M |
| night | 593 ms | 37 ms | 2.16 M | 1.27 M |

Frame rates move by 10 or so between runs of the same code (other work on the machine), so compare worst frames, chip time and triangles.
What is left: one-off frames of 50-130 ms with no shader and little script time (not explained), rubble physics (10-16 ms), shadows (about 5 of 14 ms of chip time).
