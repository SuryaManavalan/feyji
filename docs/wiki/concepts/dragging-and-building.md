---
title: Dragging things and building sites (the shrine)
type: concept
summary: Empty hands + hold fire drags any loose or rigid thing; sites in content take pieces that are let go near their slot, which is how the lingam finishes the shrine.
tags: [physics, combat, world, input]
code: [src/gameplay/systems/DragSystem.js, src/gameplay/systems/BuildSystem.js, src/content/sites.js, src/content/destructibles.js, src/render/BuildView.js, src/ui/PromptView.js, src/animation/procedural.js, assets/environment/ruins/spec.py]
tests: [tests/shrine.mjs]
related: [destruction.md, game-loop.md, island-level.md, ../reference/environment-models.md]
status: current
confidence: verified
updated: 2026-12-26
---

TL;DR: `DragSystem` pulls a rigid body by its grip point toward the holder's hands; `BuildSystem` sets a piece in when it is let go within `reach` of its slot. Other systems listen for `build.complete {site: 'shrine', by}`.

## Dragging
- Can be dragged: placements marked `loose` in `destructibles.js` (blocks, jars, baskets...) and anything already a rigid body (rubble, logs). Up to 460 kg per holder (`DRAG.carry`); several holders share the weight.
- A placement becomes a rigid body when first taken (`DestructionSystem.release`), so it can knock things and be drawn like any debris.
- Tap or hold: a press on something draggable waits 0.17 s. Released sooner it is a punch; held it takes hold. With a living character in front a press is a punch at once. A hold that starts during a punch waits for it to land and does not chain another (`dragging.pend`, read by CombatSystem).
- Target: the crosshair ray, else the nearest usable thing in front.
- The pull is an impulse capped at 1.5 x the weight, with 45 % of the weight on the hands. Stuck behind a step for 0.3 s, it is heaved up: that is what climbs the temple stairs.
- `mover.load` scales the speed (basket 3.5 m/s, 176 kg lingam 2 m/s); no sprint, jump or crouch. Weapon swap, stagger, death or a fall lets go.
- The holder ignores the body's colliders (`CharacterController.carry`) until clear of it after letting go, or they would be launched by it.
- Hands: `reach` in `procedural.js` leans the spine and solves both arms; it only acts while dragging.

## Sites
- `content/sites.js`: base placement, slots (piece, position in the base's space, reach). `reach` is measured from the piece's nearer end: dragged in backwards, the player stands between the stone and the socket.
- Service `build`: `sites.get('shrine')` has `{slots, done, locked}`. A mode sets `locked` to a text to refuse pieces; the prompt shows it. The hunt (`content/hunts.js` `build`) keeps the shrine locked until every islander is dead; finishing it wins.
- Once open, a beam of gold light stands over the needed piece, seen from anywhere through anything, and over the slot while the piece is dragged ([dread](dread.md) draws it).
- Also a small gold glint floats over a piece still needed, visible within 7 m (`GLINT` in BuildView.js).
- Needed pieces can't be lost: `ruins/yoni` and `ruins/lingam` are `fixed` (the lingam also `loose`), and a piece that ends up in the sea returns to where it lay. The temple round the shrine can still be demolished.
- The lingam lies in the masonry yard beside the loaded pallet; the drag to the temple takes about 22 s without stops (`tests/shrine.mjs` walks it).

## Not done
Sounds, throwing, saving a finished site between sessions, enemies reacting to it.
