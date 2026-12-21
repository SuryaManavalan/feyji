---
title: game.systemOf throws in production builds
type: gotcha
summary: systemOf looks systems up by constructor.name, which vite build minifies; spawning a character throws in production (dev is fine).
tags: [core, build]
code: [src/core/Game.js, src/gameplay/spawn.js, tools/audit/filmstrip.mjs]
status: current
confidence: verified
updated: 2026-12-21
---

## Symptom
`npm run build` + `vite preview`: "no system EquipmentSystem" when a character spawns. `npm run dev` works.

## Cause
`Game.systemOf(name)` compares `s.constructor.name`; the production minifier renames classes.
Callers: `spawn.js` (`EquipmentSystem`), `tools/audit/filmstrip.mjs` (`CameraSystem`, dev server only).

## Fix
Not fixed yet. Options: give each system an explicit `static id = 'EquipmentSystem'` and match on it, or keep
class names in the minifier. Don't add new `systemOf` callers until then.

## Guard
none yet (no production-build test).

## Found
2026-12-21, reported by the environment session.
