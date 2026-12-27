---
title: Cannibal islander
type: reference
summary: Gaunt albino enemy built by the standard character pipeline; spawned with G; has no AI yet.
tags: [character, enemy, pipeline]
code: [assets/characters/cannibal_islander/spec.py, src/content/characters.js, src/debug/DebugSystem.js, public/models/cannibal_islander.json]
tests: [tests/assets.mjs]
related: [cannibal-gear.md, rock-weapon.md, charkit-creature-parts.md, zombie-clips.md, ../gotchas/body-skin-pulled-by-spring-bones.md, ../gotchas/eyes-drift-from-lids.md, ../gotchas/level-dark-missing-kit.md]
status: current
confidence: verified
updated: 2026-12-22
---

An uncanny, starved man: slightly too many bones, odd bone structure, blotched pigment, no pupils. Same pipeline and texture treatment as the Chola warrior, with no character-specific code in the kit.

## Use it

- In game: press **G** to spawn one 2.2 m ahead, facing you; each press brings the next mask (`DebugSystem.js:ENEMIES`). Play as one with `?c=cannibal_islander` (or `cannibal_smiler`, `cannibal_infant`, `cannibal_borrowed`).
- Masks, weapons, body paint, necklace and the camp: [islander gear](cannibal-gear.md).
- Rebuild: `npm run mesh -- cannibal_islander`, then `npm run char -- cannibal_islander all`. Motion or weight changes need only `rig export`.

- Only a dark screen? See [a level model is missing](../gotchas/level-dark-missing-kit.md).

## Design brief (from the user's mock-up)

| Trait | How the spec does it |
|---|---|
| Too many bones | 13 rib pairs, 19 spine beads, 4 phalanges per finger, extra joint knobs, collarbone horns |
| Odd structure | `arm_length=1.17`, `head_size=1.17`, hollowed belly and flanks |
| Odd pigment | `paint_skin`: chalk / rose / bruise / brown `patches`, flushed joints, `SORES` as `lesion`s |
| No pupils | `paint_eyes`: a milky disc, with `pupil` set to the disc's own light colour |
| Costume | long blond hair, torn brown wrap with flaps, rope belt, rock in the right hand |

## Facts

- About 8,700 triangles with the necklace (over the 5-8k NPC budget); a mask adds 2,000 to 3,800, 512 px / 64-colour texture.
- Spring bones: HairL, HairR, HairBack, FlapFront, FlapBack, Cords.
- Clips: see [Zombie clips](zombie-clips.md). Clips outside that set are the ordinary ones bent by `hunch()` in the spec.
- The zombie clips fold almost only at the top of the spine, which crushed the chest. The spec spreads the bend over Spine / Spine1 / Spine2 and lifts the chin so the eyes show.
- Unarmed: scratch, then bite, 16 damage each; tuned in `characters.js` (`tuning.attack.unarmed`). It uses a wide `tolerance` (0.55) because the bite reaches less far than a punch.

## Not built

- **AI**: a spawned islander only idles.
- Backward gaits (`walk_b`, `run_b`) have no shambling version.
- No automated test covers the islander's fighting. A throwaway simulation on 2026-12-21 had the scratch hitting at 1.0, 1.3 and 1.6 m, and the bite following up only at 1.0 m.
