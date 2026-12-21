---
title: Melee combos and click spam
type: concept
summary: Combos alternate strikes per item; one buffered click; a strike always lands before the next starts; follow-ups crossfade from the current pose.
tags: [combat]
code: [src/gameplay/systems/CombatSystem.js, src/content/items.js, src/gameplay/tuning.js, src/animation/AnimationSystem.js, src/gameplay/systems/EquipmentSystem.js]
tests: [tests/movement-combos.mjs]
related: [strike-aim.md, ../decisions/0002-strikes-land-before-the-next.md]
status: current
confidence: verified
updated: 2026-12-21
---

TL;DR: `melee.combo` lists the strikes (sword: forehand, backhand; fists: right cross, left jab). Clicks during a strike buffer one follow-up; it starts `recover` s after the hit (never before), crossfading from the current pose. Cadence at max spam: fists 0.27 s, sword 0.33, mace 0.38, spear 0.43.

## How it works
| Rule | Where |
|---|---|
| combo entry: clip name or `{clip, from}` (`from` = entry phase when chained, e.g. forehand from its wind-up apex after a backhand) | `items.js`, `CombatSystem.start` |
| one buffer: a click during a strike sets `attack.queued` (more clicks don't stack); holding fire also chains | `CombatSystem.update` |
| chain point: `min(hitAt + recover, dur)`; chaining happens *before* time advances that step | `CombatSystem.update` ([gotcha](../gotchas/chained-strike-clock-offset.md)) |
| combo resets after `tuning.attack.comboReset` s idle | `CombatSystem.update` |
| crossfade: previous strike overlay `release`d over 0.1 s, new one fades in over 0.1 s (`handover`) | `AnimationSystem` `attack.start` |
| weapon swap cancels the strike and the combo (`attack.cancel`) | `EquipmentSystem.update` |
| attacks blocked while mantling / staggered | `CombatSystem.update` |

## Invariants
- Never start a follow-up before the current strike's hit (animations would be cut mid-swing).
- `recover` per item = feel knob; heavier weapons longer.

## Where to change it
Numbers: [combat tuning](../reference/combat-tuning.md).
`src/content/items.js` (`combo`, `recover`), `src/gameplay/tuning.js` `attack` (`chainAfterHit` default, `comboReset`, `standStill`).
