---
title: Animation layering
type: concept
summary: How a character pose is built each frame: layered clip samples, overlays with envelopes, then procedural post-pose layers.
tags: [animation]
code: [src/animation/fallback.js, src/animation/Animator.js, src/animation/LayeredMixer.js, src/animation/procedural.js, src/animation/AnimationSystem.js]
related: [strike-aim.md, ../gotchas/chest-lock-swings-held-weapon.md, ../gotchas/mixer-skips-unchanged-writes.md]
status: current
confidence: verified
updated: 2026-12-21
---

TL;DR: clips are split into a lower (`lo`: hips + legs) and upper (`up`: Spine and above) action; the Animator hands the mixer a weighted sample list per frame, overlays (attacks, landings, slides) scale what's beneath them per layer, and `postPose` adds procedural layers on top.

## How it works
| Stage | Where | What |
|---|---|---|
| Locomotion samples | `Animator.update` → `loco()` | idle / walk / run / crouch sets, directional blends (`dirBlend`); armed grips play directional legs (`lo`) + the grip's forward clip on `up` |
| Overlays | `Animator.overlay()` | one-shots/loops with `fadeIn`, `fadeOut`, `lower` (share of the legs), `upper`, `rate`, `from` (start phase), `tail` (hold the last pose), `frame` (strike: restore its hip frame) |
| Overlay end | `Animator.endOf()` / `release()` | ends at `end*dur + tail`, or wherever `release(o, sec)` cut it short; fades over the last `fadeOut` |
| Mixer | `LayeredMixer.apply()` | sets weights/times directly (no mixer-side fades); same clip twice sums |
| Post-pose | `procedural.postPose()` | 1 orientation warp · 2 hip counter-warp · 3 strike frame restore · 4 chest lock (+ steady bones) · 5 aim offset (yaw twist, pitch) · 6 strike pitch |
| Guard | `PoseGuard` | restores the clean pose of procedurally edited bones each frame |

Strikes (`AnimationSystem` `attack.start`): `frame: true`, `tail` so short clips fade after the hit, `handover` crossfade when a combo chains.

## Invariants
- Overlay time must equal the simulation's clip time: sim times clips from meta, presentation from the GLB ([decision 0001](../decisions/0001-sim-times-clips-from-meta.md)).
- Anything rotating a bone in `postPose` must be in `PROCEDURAL_BONES` (else it accumulates: [gotcha](../gotchas/mixer-skips-unchanged-writes.md)).
- The chest lock must put `STEADY_BONES` (Head, RightHand) back ([gotcha](../gotchas/chest-lock-swings-held-weapon.md)).
- A fade-out must never start before a strike's hit ([gotcha](../gotchas/short-strike-faded-before-hit.md)).

## A clip that isn't there
Weights that don't add up to 1 are filled by three.js with the **bind pose**: that was the crew's T-pose (they ran, fell and dragged with only stand / walk / turn clips; a gait without a clip also made the phase NaN). `fallback.js`: `nearest()` picks the next best clip, `whole()` fills what is still missing with the idle. `animator.missing` lists what was asked for in vain; `tests/crew.mjs` fails if the crew's isn't empty.

## Where to change it
- New overlay behaviour: `Animator.overlay` options; event wiring in `AnimationSystem.init`.
- New procedural layer: `procedural.postPose` (keep the order above), add touched bones to `PROCEDURAL_BONES`.

## See also
[Strike aim](strike-aim.md) · [Melee combos](melee-combos.md) · [Root motion](root-motion.md)
