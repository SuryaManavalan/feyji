---
title: Combat tuning
type: reference
summary: Per-weapon melee numbers and the shared attack tuning, with where they live.
tags: [combat]
code: [src/content/items.js, src/gameplay/tuning.js]
related: [../concepts/melee-combos.md, ../concepts/strike-aim.md]
status: current
confidence: verified
updated: 2026-12-21
---

| item | combo | contactAt | tolerance (m) | recover (s) | damage | knockback |
|---|---|---|---|---|---|---|
| fists (`tuning.attack.unarmed`) | cross R, jab L | fist | 0.25 | 0.08 | 20 | no |
| spear | thrust | 0.95 | 0.25 | 0.22 | 25 | no |
| sword | forehand (from 0.17 when chained), backhand | 0.7 | 0.4 | 0.14 | 30 | no |
| mace | as sword | 0.85 | 0.35 | 0.22 | 35 | yes |

Shared (`tuning.attack`): `standStill` 0.4 m/s (below: the strike owns the legs + lunge), `chainAfterHit` 0.1 (default recover), `comboReset` 0.45 s, `pivot` 1.0 m (fallback), `maxPitch` 55°; `strikeFaceRate` 30/s.

Values are feel estimates (2026-12-21); `reach`/`arc` remain as fallbacks for clips without contact data.
