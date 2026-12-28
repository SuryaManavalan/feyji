---
title: Coins, collectibles and things to wear
type: concept
summary: Coins, beads, bells and Kadamban's pages lie in the levels or fall from the dead and from breaking jars; the purse keeps them, and the shop sells things for the hero and the ship.
tags: [gameplay, ui, campaign]
code: [src/content/collectibles.js, src/content/cosmetics.js, src/platform/purse.js, src/gameplay/systems/PickupSystem.js, src/render/PickupView.js, src/render/WornView.js, src/render/icons.js, src/ui/Shop.js, tools/ui/panel.py, assets/environment/finds]
tests: [tests/pickups.mjs]
related: [campaign.md, title-and-voyage.md, game-loop.md]
status: current
confidence: verified
updated: 2026-12-27
---

TL;DR: what lies where is `COLLECTIBLES` (by `hunt.spec.id`), what can be worn is `cosmetics.js`. Walk over a thing to take it. **I** or **Tab** opens the bag; `services.shop.open()` opens the same panel for buying, also with no player spawned.

- **Kinds:** coins count; beads, bells and pages are kept (`found`), so each one can only be found once. Eight beads or four bells unlock an item that no money buys.
- **Food** (`FOOD`, one per island) is for Nambi: `feed` in the story adds 25 health for good. It is not kept as found but lies there again on every visit until `P.fed` has the island: the story's flags last one visit, so a player who died before cooking it would lose it for ever.
- **Coins** also come from the dead (2-4), from breaking the crew camp's jars and baskets, and 25 for setting the lingam.
- **Saved** in the progress record as `purse {coins, owned, worn, found}`. `purse.js` is pure functions; only `PickupSystem` writes. After `hunt.won` it saves once more, a microtask later, because the progress record is written then too.
- **Events:** `pickup {id, kind, item}`, `purse.change`.
- **Wearing:** hero slots neck, arms, chest follow bones (`dressHero`); ship slots yard, rails, bow, bells sit at `HULLS` points. `dressShip(group, worn, boat)` and `wave(t)` work for any scene that shows the ship.
- **Models** are the kit `finds` (`assets/environment/finds/spec.py`), instanced. Streamers wave by the cloth shader; lamp flames are `flame()` in `WornView.js`.
- **Shop and bag:** frame and rows are pixel textures from `tools/ui/panel.py` (`public/ui`); each picture is drawn once from the model itself (`render/icons.js`, `icon` in `cosmetics.js`).
- **Pages** say things outright ([dialogue](dialogue.md)). The boy in the small boat is Sattan; the pages never name him, he tells it himself on the third island.

## Not done
Nobody has judged the prices by playing.
