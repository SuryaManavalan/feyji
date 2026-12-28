---
title: Melee combat research
type: source
summary: Attack turns, announced blows, enemies that give each weapon a use, block and parry, the boss as an exam; and what we took from it.
tags: [combat, enemies, design]
status: current
updated: 2026-12-27
---

Raw: [`reports/Melee combat design.md`](../../../reports/Melee%20combat%20design.md) (from search summaries; the frame counts are second-hand).

| finding | in the game |
|---|---|
| few attack at once | `crowd` in `fighter.js` and `darter.js` |
| every blow is announced | `npc.windup`: orange glow, 0.4 to 1 s |
| a nudge to the right weapon, not a lock | `toughness`, shields, sweeps: every weapon can win every fight, at a different price (`tests/enemies.mjs --table`) |
| early is a block, in time is a parry, hammering is neither | `GuardSystem`: 0.24 s, `lull` 0.45 s |
| the boss asks for what was learned | the king's phases: the big one's swing, then a pack as well, then a charge |

Used for: [NPC AI](../concepts/npc-ai.md), [campaign](../concepts/campaign.md).
