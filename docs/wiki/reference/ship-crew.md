---
title: The ship's crew
type: reference
summary: Four Tamil sailors whose bodies, skin and clothes follow from their work; built from shared charkit parts.
tags: [character, charkit, art]
code: [assets/characters/ship_master/spec.py, assets/characters/ship_cook/spec.py, assets/characters/oarsman/spec.py, assets/characters/helmsman/spec.py, tools/charkit/people.py, tools/charkit/anatomy.py, tools/charkit/garments.py]
related: [../concepts/dialogue.md, art-direction.md, chola-galley.md]
status: current
confidence: verified
updated: 2026-12-27
---

TL;DR: a new townsman or sailor = body numbers + `SKIN` tone + hair + clothes, through `tools/charkit/people.py` (`figure`, `skin_paint`, `cloth_paint`, `stand`, `person`).

| who | body | skin | wears | why |
|---|---|---|---|---|
| Ilango, master | 1.75 m, broad, heavy over muscle, about 50 | `wheat` | turban, fine long veshti, red sash, gold | lives under the awning, does not haul |
| Nambi, cook | 1.60 m, very fat | `copper` | veshti doubled to the knee, soot stains, shoulder cloth, ladle | eats what he cooks |
| Maran, oarsman | 1.85 m, lean, cut back and arms | `deep` | hitched loincloth, sweat cloth, rope coil | rows and climbs in the sun |
| Sattan, helmsman | 1.64 m, old, sinewy, age spots | `dark`, sun-darkened further | long veshti, shawl, heavy earrings, beads | fifty years at the steering oar |

- **Skin:** `skin_tones(base)` derives every face and body colour from one; palms, soles and lips change less than the rest. `sun` darkens shoulders, forearms and face only.
- **Fat** goes in `Humanoid.soft` (`paunch`, `soft_chest`): part of the torso itself, so cloth drapes over it. Bones and muscle grooves (`definition`) go in `details`.
- **Talking:** Ilango (`talk_general`) and Sattan (`talk_hands`, idle `idle_old`) use Mixamo clips (`ACTING` in `tools/blender/lib/anim/clips.py`), set per person with `motion={'talk': {'cycle': ...}}`. Nambi has `talk_amused`, Maran `talk_one_hand`. All but Sattan stand in the procedural `idle_proc`.
- **Moving about:** anybody who comes along is built with `anims=COMPANION` (people.py): the player's moveset without the weapons. `CIVILIAN` is for people who only stand and talk.
- **A chosen clip brings its own posture:** `people.py` leaves its posture tweaks out for that cycle; a stoop added to an old man's clip bent him double.
- **Nambi** stands in the hold (`deck: 'hold'` in `src/content/crew.js`), by the hearth.
- **Cloth is solid inside** (`veshti`): as a thin shell its unseen inner wall poked through the outer one after decimation, as dark slivers.
- **White hair** as a smooth cap reads as a knitted hat; short `curls` with a high hairline read as hair.
- **Look at people in the game:** stand 1.7 m in front of them, press E; the dev build has `window.__game`.
- **Period:** bare chests, veshti, turban, topknots and ear ornaments follow Pallava and Chola sculpture ([costume](https://www.cmi.ac.in/gift/Archeaology/arch_costume.htm), [jewellery](https://www.cmi.ac.in/gift/Archeaology/arch_jewellery.htm)); what ordinary sailors wore is a judgement call. Names are invented.
