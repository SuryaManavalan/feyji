---
title: Game is dark: a level model is missing
type: gotcha
summary: A missing environment kit used to stop the whole level loading; it is now skipped with a warning.
tags: [world, loading]
code: [src/world/Scenery.js, src/render/envkit.js, src/platform/assets.js, src/world/island.js]
related: [../reference/cannibal-islander.md]
status: current
confidence: verified
updated: 2026-12-21
---

## Symptom

Only a dark screen, the crosshair and the controls line. The console shows `Unexpected token '<', "<!DOCTYPE "... is not valid JSON`.

## Cause

`island.js` listed a kit (`camp`) that hadn't been built. Vite answers a missing file with `index.html` and status 200, so the loader fails while parsing instead of reporting a 404. The error stopped `main.js` before the player spawned.

## Fix

`Scenery.load` and `Scenery.place` leave out missing kits and models with a `console.warn`. If something is absent from the level, look for `left out` in the console, then build it with `npm run env -- <kit> all`.

## Guard

The skip in `Scenery.js`. It is deliberate, so the user can playtest while kits are being made. It covers environment kits only: a missing character or prop file still fails.

## Found

2026-12-21, reported by the user.
