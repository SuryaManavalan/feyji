---
title: Chola galley
type: reference
summary: The hero's ship at the landing; what is history, what is invented, how it is built, its sockets, and how to make a bigger one.
tags: [world, art, ship]
code: [assets/environment/ship/spec.py, tools/charkit/env/ship.py, tools/charkit/env/patches.py, tools/charkit/env/statuary.py, src/world/island/landing.js]
tests: [tests/island.mjs]
related: [environment-models.md, ../pipelines/environment-kits.md, ../concepts/island-level.md]
status: current
confidence: verified
updated: 2026-12-26
---

TL;DR: `ship/galley` (22 m) and `ship/gangplank`, run onto the sand at the eastern beach where the player arrives. The whole ship is Murugan's peacock: head at the bow, wings on the sides, tail spread behind his shrine at the stern. The user asked (2026-12-26) for Chola style, exaggerated and ornamented, with fire weapons at the bow that do not fire yet; galleon-sized ships are planned for later in the game.

## History and invention
No Chola ship survives and no detailed contemporary picture of one is known, so the form is pieced together:

| part | from |
|---|---|
| high stem and stern, tall oblong sails, steering oars on the quarters | [Ajanta mural](https://www.worldhistory.org/image/9105/ancient-indian-ship/) |
| two masts | [Satavahana ship coins](https://www.worldhistory.org/image/9104/satavahana-ship/) |
| general massing | [ASI model in the Tirunelveli museum](https://www.worldhistory.org/image/9107/chola-ship/), a modern reconstruction |
| planks sewn with cord, no nails | [Indian Ocean sewn boats](https://eprints.soton.ac.uk/447372/1/Tanner_Thesis_Volume_1.pdf) |
| the peacock form | [mayurpankhi barges](https://collections.lacma.org/node/243991), much later than the Cholas |
| Murugan | the stance of Chola bronzes |
| fire siphons | invented. The "Chola flame-thrower" is only found as an [unsourced line](https://military-history.fandom.com/wiki/Chola_Navy) |

## Sockets
In `public/models/env/ship.json`, model space, `{p, dir}`: `fire_beak`, `fire_port`, `fire_starboard` (muzzles), `helm`, `gate`. Nothing uses them yet.

## Building blocks
- `Hull` (`ship.py`): one form (`half(x, z)`, `sheer(x)`) gives the sewn planking, bulwark, decks, breaks, gate and wall colliders. A bigger ship is another `Hull`; hang parts on it with `half` and `sheer` instead of typed coordinates.
- `Patches` (`patches.py`): surfaces given as functions, where one function returns both relief and paint (feathers, petals, jewels, ropework). Use it for thin or ornamented sheets that an SDF would need far too many cells for.
- `statuary.py`: `Peacock`, `yali`, `cauldron`, `murugan`, `vimana`, `standing_lamp`.

## Traps
- A patch piece must enclose a positive volume or meshing turns it inside out: keep decks in the hull's piece, and give sheets two faces.
- Large thin SDF pieces need `bounds` on the `EnvPiece`; anything outside them is cut off without a warning.
- Ship and plank share one coordinate frame, so both are placed at the same point (`landing.js`). Moving the ship means checking the plank's foot against the sand.
- `mesh_env.py ship galley__peacock` re-sculpts a single piece; the whole kit takes several minutes.
