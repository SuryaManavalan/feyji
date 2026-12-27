---
title: Rock weapon
type: reference
summary: The islanders' hand stone: model and melee bash exist; finding, picking up and throwing it are not built.
tags: [item, weapon, prop]
code: [assets/props/rock/spec.py, src/content/items.js, public/models/props/rock.json]
tests: [tests/assets.mjs]
related: [cannibal-islander.md]
status: current
confidence: verified
updated: 2026-12-21
---

The user wants the rock to be three things: an object found around the world, a bashing weapon and a throwing weapon. Only the bash works today.

| Use | State |
|---|---|
| Model | done: 180 triangles, 128 px / 24-colour texture, closed on every side so it can lie on the ground |
| Bash | done: item `rock`, grip `one_hand`, 28 damage, knockback |
| Found in the world / picked up | **not built**: the game has no pickup system |
| Thrown | **not built**: the game has no projectile system |

## Facts

- The islander bashes with `attack_slash`, then `attack_backslash`, through its `one_hand` grip variants. `fist()` in its spec closes the right hand on the rock in the carry clips.
- In a throwaway simulation on 2026-12-21 the first swing hit at 1.0, 1.3 and 1.6 m. The second never connected; knockback from the first is the likely reason, but that is unconfirmed.
- When pickups or thrown weapons are built, the rock is the intended first user.
