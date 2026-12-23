---
title: Ranged weapons and projectiles
type: concept
summary: Hold fire to draw, release to shoot; the shot is a point under gravity (bullet drop), swept against the world and capsules, aimed so it lands on the crosshair minus its drop.
tags: [combat, weapon, physics, animation]
code: [src/gameplay/systems/RangedSystem.js, src/gameplay/systems/ProjectileSystem.js, src/gameplay/combat/ballistics.js, src/render/RangedView.js, src/render/ProjectileView.js, src/content/items.js, src/ui/Hud.js]
tests: [tests/ranged.mjs]
related: [../reference/slingshot.md, strike-aim.md, animation-layering.md]
status: current
confidence: verified
updated: 2026-12-22
---

TL;DR: an item with `ranged` (items.js) is shot by `RangedSystem`, not swung. Hold fire to draw (`combat.draw`), let go to shoot. Power = smoothstep(t / drawTime) lerps speed and damage. `ProjectileSystem` integrates the shot exactly under gravity and sweeps each step, so drop = g t²/2 and nothing tunnels.

## Flow
1. **Draw.** Press or hold `fire` with the cooldown over and ammo left: `combat.draw = {t, release}`, sprint ends, `draw.start` fires. With no ammo you get `ranged.empty` (the HUD count turns red) instead. Mantle, stagger, slide or a weapon swap cancels it (`draw.cancel`).
2. **Release.** Letting go sets `release`, and the shot goes once `t >= minDraw`, so a tap is a weak quick shot.
3. **Fire.** The muzzle (`ranged.muzzle`, body frame, +X = left) is placed at the fork in the drawn pose. The aim ray (camera for players) is advanced to muzzle depth and traced into the world (`aimPoint`). The shot flies muzzle -> that point, so at short range it lands on the crosshair minus only its drop. `ranged.fire` carries power, speed and ammo left.
4. **Fly.** `spawnProjectile` makes a `projectile` entity. Each sim step it moves exactly (pos + v t + g t²/2), and `sweep` tests the segment against `physics.raycast` and the character capsules (`segSeg`), never the owner. A hit emits `damage` and `projectile.hit`. After 6 s, or below y = -60, it is removed (`projectile.end`).

## Tuning (slingshot)
| | |
|---|---|
| drawTime / minDraw | 0.7 s / 0.12 s |
| speed / damage | 16-44 m/s / 8-32, by power |
| drop | 1.07 m at 20 m at full power (`dropAt`) |
| moveMul | 0.6 while drawing (movement treats a draw as attacking: no sprint) |
| cooldown | 0.25 s between shots |

## Presentation
- **Animation.** `AnimationSystem`: `draw.start` plays `ranged_draw` (the bow nock clip, timed to `drawTime`) and chains into the `ranged_aim` loop. `ranged.fire` snaps to `ranged_shoot`. All are upper body only (`lower: 0`), so the legs keep moving.
- **Closed off-hand.** The plain clips hold the left hand open. The item's `fingers` (`{clip, t, bones}`) poses those finger bones from a clip while the item is held (`Animator.setFingerHold`). The bones are in `PROCEDURAL_BONES`.
- **Pouch.** `RangedView` moves the slingshot's pouch morphs toward the RightHand bone while drawing, clamped to `max_draw`, and springs it back on `ranged.fire`.
- **HUD.** A draw ring around the crosshair (gold at full power) and the ammo count.

## Adding another ranged item
Give it `ranged` (and `slot`/`fingers` if it is held in the off hand). The rock throw can reuse `spawnProjectile` with the `throw` clip (already baked for the warrior, hit = release). The blowpipe's meta already has a `muzzle`.

## Checks
- `tests/ranged.mjs`: tap and full-power shots, drop matches g t²/2, a close shot lands on the crosshair, hits a character but never the shooter, walls stop it, thin planks don't let it through, empty click, slowdown, swap cancels, cooldown.
- By eye: `npm run film -- --weapon slingshot --action shoot --hold 50`.
