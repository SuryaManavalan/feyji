---
title: Cannibal islander gear and camp
type: reference
summary: Lore limits, the uncanny masks and why they work, jawbone club, blowpipe, body paint, and the camp's own kit.
tags: [enemy, prop, world, art]
code: [assets/props/mask_common.py, assets/props/mask_smiler/spec.py, assets/props/mask_infant/spec.py, assets/props/mask_borrowed/spec.py, assets/props/jawbone_club/spec.py, assets/props/blowpipe/spec.py, assets/environment/cannibal_camp/spec.py, tools/charkit/masks.py, tools/charkit/bones.py, src/world/island/camp.js, src/content/characters.js]
tests: [tests/assets.mjs, tests/island.mjs]
related: [cannibal-islander.md, environment-models.md, rock-weapon.md, ../gotchas/outline-closes-small-holes.md, ../concepts/ranged-weapons.md]
status: current
confidence: verified
updated: 2026-12-22
---

TL;DR: press **G** repeatedly to meet the four islanders (bare, smiler, infant, borrowed). The camp is `src/world/island/camp.js`.

## Lore limits (user, 2026-12-22)
- The islanders are very primitive, almost animalistic. Their things are found, snapped, tied, stretched or smeared: never carved, forged or built to last. No altar: too advanced for them.
- The temple ruins are **not** theirs. An older, more advanced civilization built them.
- The camp should disturb. It does so by suggestion (bones, stains, empty ties, faces), not open gore; that last part is our choice, not the user's.

## Masks
Goal: uncanny, "almost human, but not quite". What the research says, and where it is used:

| Principle | Use |
|---|---|
| One feature at a different realism from the rest is eerier than a uniformly odd face ([MacDorman 2009](https://scholarworks.indianapolis.iu.edu/items/e8fb6458-ddad-4067-b877-1207d720ba0c)) | real teeth in a waxy face; painted irises in chalk |
| Small displacements of features on a realistic upright face ([Diel & Lewis](https://pmc.ncbi.nlm.nih.gov/articles/PMC8982630)) | pupils that disagree; a face that slipped |
| A happy mouth under frightened eyes ([BPS](https://bps.org.uk/psychologist/eroding-uncanny-valley)) | the smiler |

| prop | idea |
|---|---|
| `mask_smiler` | ageless waxy face, too-wide delighted mouth with 22 small teeth, wide eyes; the wearer's milky eyes show behind |
| `mask_infant` | a baby's proportions at adult size, shell eyes too far apart, tiny shut mouth |
| `mask_borrowed` | tanned second face sewn on too high: its own eyes are stitched shut on the wearer's brow |

- Each is a parametric `Face` hollowed by the wearer's own face (`masks.mask_shell`), so it always fits: change `WEARER` in `mask_common.py` for another head. `Face.lines=False` removes every wrinkle, which is what makes a face ageless.
- Socket `face` (bone Head): origin at the head centre, +Y up, +Z out of the face. Worn through `worn: { face: 'mask_…' }` in `characters.js`.
- The ink line must stay thin: [outline closes small holes](../gotchas/outline-closes-small-holes.md).
- Hair locks are lifted (`lift` in `side_locks`) to fall over a mask, not through it.

## Weapons
| item | notes |
|---|---|
| `jawbone_club` | half a beast's jaw tied to a crooked branch; `one_hand` clips |
| `blowpipe` | scorched cane, bone mouthpiece, thorn darts. **Only jabs so far**: shooting needs a blowing clip and a `ranged` entry. Its JSON has `mouth` and `muzzle` |

## On the body
`body_paint` in the islander spec: soot band across the eyes with runs, a second mouth in ash and soot, finger drags of ochre, forearms dipped in soot. `bone_necklace`: finger bones and teeth on two gut strings, a very small skull in the middle.

## Kit `cannibal_camp`
`cook_pit` (a rack with ties at wrist, ankle and neck spacing), `bone_chimes`, `watcher` (stick figure in a skin with a clay face), `face_frame` (a face drying on a hoop), `cage`, `smoke_rack`, `bone_heap`, `skull_stakes`. Watchers, frames and stakes are placed to face the path. Reusable bones: `charkit/bones.py` (`long_bone`, `rib`, `human_skull`, `beast_jaw`, `snapped`).
