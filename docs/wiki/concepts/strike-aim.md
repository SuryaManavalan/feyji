---
title: Strike aim
type: concept
summary: Melee strikes are posed (body yaw + spine pitch) so their exported contact point lands on the crosshair ray at the hit; hits test that same strike segment.
tags: [combat, animation]
code: [src/gameplay/combat/aim.js, src/gameplay/systems/CombatSystem.js, src/gameplay/systems/MovementSystem.js, src/animation/AnimationSystem.js, src/animation/procedural.js, tools/blender/stages/export.py]
tests: [tests/movement-combos.mjs, tests/npc.mjs, tests/assets.mjs, tools/audit/strike-aim.mjs]
related: [animation-layering.md, melee-combos.md, ../decisions/0003-aim-strikes-by-posing-the-body.md, ../runbooks/audit-animation.md]
status: current
confidence: verified
updated: 2026-12-26
---

TL;DR: the pipeline exports where each attack connects at its hit frame; `CombatSystem` solves a facing yaw and a spine pitch that put that point on the crosshair ray, re-solving every step until the hit; presentation applies exactly that pose. Measured: fresh strikes within ~2° of the crosshair, all weapons, standing/running/strafing.

## How it works
| Piece | Where | What |
|---|---|---|
| Contact export | `export.py:contact_points` → `meta.contacts[clip]` | at the `hit` event: `pos` (hand_R socket for armed `clip@grip`, fist bone tail for unarmed), `dir` (weapon axis), `upper` (same strike on locomotion hips), `spine` / `spine_upper` (Spine, Spine1, Spine2 joints). Character space: x left, y up, z forward |
| Contact at runtime | `aim.js:contactLocal` | `pos + dir * length * contactAt` (item `melee.contactAt`, prop meta `length`); blends `upper`→`pos` by how much of the legs the strike owns |
| Aim ray | `CombatSystem.aimRay` | `intent.aimOrigin/aimDir` = the camera (set by `LocalControlSystem`); NPCs default to chest height along aimYaw/aimPitch |
| Soft lock | `CombatSystem.lockOn` | a character (mover) within `attack.assist.range` (2.6 m) and within `assist.cone`/2 (35°) of the aim direction takes the strike: the aim ray is turned onto its chest before solving. Asked for (2026-12-26): swings at an enemy in shrubs hit the shrubs. A strike that hits a character sends no `impact` to the scenery (`attack.strike`), so the shrubs aren't cut |
| Solve | `aim.js:solveStrike` | bisection on pitch: rotate the contact through the spine chain (`pitchLocal`), find where the ray is at the contact's radius; yaw = bearing to that point minus the contact's own bearing |
| Facing | `MovementSystem` | while attacking, facing → `strikeAim.yaw` at `strikeFaceRate` |
| Pitch | `AnimationSystem` → `postPose strikePitch` | split evenly over Spine/Spine1/Spine2 (same chain the solver rotates) |
| Hit test | `CombatSystem.strike` | segment shoulder→contact (posed) vs every other body's capsule, `tolerance` per item |

## Invariants
- The solver's rotation model must match `postPose`'s (same joints, same split). Changing one means changing both.
- The over-shoulder crosshair runs right of the character's centre line; tests must put targets under the crosshair ([gotcha](../gotchas/crosshair-right-of-centre.md)).
- Contact data is only right if clip timing is exact ([gotcha](../gotchas/glb-clips-play-slow.md), [gotcha](../gotchas/chained-strike-clock-offset.md)).

## Where to change it
- Where a weapon connects: `src/content/items.js` `melee.contactAt`, `tolerance`.
- Pitch limit / default pivot: `tuning.attack.maxPitch`, `pivot` (used only without exported spine joints).
- A new attack clip needs a `hit` event; armed variants need the weapon socket; see [add an attack](../runbooks/add-an-attack-clip.md).

## See also
[Audit](../runbooks/audit-animation.md) · [Decision 0003](../decisions/0003-aim-strikes-by-posing-the-body.md)
