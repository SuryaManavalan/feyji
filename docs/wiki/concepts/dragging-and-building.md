---
title: Dragging things and building sites (the shrine)
type: concept
summary: Empty hands + hold fire drags any loose or rigid thing, alone; with others at its ends and sides it is carried; sites in content take pieces that are let go near their slot, which is how the lingam finishes the shrine.
tags: [physics, combat, world, input]
code: [src/gameplay/systems/DragSystem.js, src/gameplay/carry.js, src/gameplay/companions/carry.js, src/gameplay/systems/BuildSystem.js, src/content/sites.js, src/content/destructibles.js, src/render/BuildView.js, src/ui/PromptView.js, src/animation/procedural.js, assets/environment/ruins/spec.py]
tests: [tests/shrine.mjs, tests/crew.mjs]
related: [destruction.md, game-loop.md, island-level.md, ../reference/environment-models.md]
status: current
confidence: verified
updated: 2026-12-27
---

TL;DR: `DragSystem` pulls a rigid body by its grip point toward the holder's hands; `BuildSystem` sets a piece in when it is let go within `reach` of its slot. Other systems listen for `build.complete {site: 'shrine', by}`.

## Dragging
- Can be dragged: placements marked `loose` in `destructibles.js` (blocks, jars, baskets...) and anything already a rigid body (rubble, logs). Up to 460 kg per holder (`DRAG.carry`); several holders share the weight.
- A placement becomes a rigid body when first taken (`DestructionSystem.release`), so it can knock things and be drawn like any debris.
- Tap or hold: a press on something draggable waits 0.17 s. Released sooner it is a punch; held it takes hold. With a living character in front a press is a punch at once. A hold that starts during a punch waits for it to land and does not chain another (`dragging.pend`, read by CombatSystem).
- Target: the crosshair ray, else the nearest usable thing in front.
- The pull is an impulse capped at 1.5 x the weight, with 45 % of the weight on the hands. Stuck behind a step for 0.3 s, it is heaved up: that is what climbs the temple stairs.
- `mover.load` scales the speed (basket 3.5 m/s, 176 kg lingam 1.9 m/s alone; numbers: `CARRY` in tuning.js); no sprint, jump or crouch. Weapon swap, stagger, death or a fall lets go.
- The holder ignores the body's colliders (`CharacterController.carry`) until clear of it after letting go, or they would be launched by it.
- Hands: `reach` in `procedural.js` leans the spine and solves both arms; it only acts while dragging.

## Carrying together (`gameplay/carry.js`)
Alone the player drags. With somebody at the far end the stone is **carried**: `DragSystem.carry` switches to it by itself and back.
- It stays a rigid body. Each step `carryStep` *sets* its velocity and spin to what brings it to the hands (near end in the player's, far end at hand height over the far helper's ground, so it tilts on steps); the solver still stops it at walls. Caught on something, it is heaved up to 0.55 m higher.
- **Places come from the shape** (`frameOf`, `slotsOf`: the box round its boxes): far end, then pairs along the sides. Each has where to stand and two hand points in body space, under the lower edges.
- Helpers are towed (`mover.tow`): their velocity is the stone's at their place, so feet match by themselves. `mover.faceYaw` turns body and stone together, whatever the aim says.
- At a side without room (gate post) or ground (edge), a helper lets go after 0.25 s, walks behind and takes hold again. With fewer hands it goes slower but doesn't fall.
- A stone needs `mass / 460` people to leave the ground (`dragging.waits` = how many are missing). The crystal: the player and three.
- Speed: `pace(mass, players, helpers)`. The 176 kg lingam backwards: 1.9, 2.6, 3.1, 3.5, 3.9 m/s with 0 to 4 helpers.
- Those at the sides wait for the far end to be taken. If whoever goes there is still far off after 0.8 s, one who waits changes places with them (else one stuck helper leaves all of them standing idle).
- Let go, it is lowered (`lowerStep`), hands on it until it is down; then they step back.
- Traps: `body.carried` keeps the forced velocity from counting as blows (DestructionSystem). Whoever comes along must never shove the player (DialogueSystem used to: helpers pushed the player off the stone). Hands are drawn from the *interpolated* body, else they swim on it.
- Look at it: `npm run film:crew -- --scene carry --helpers 4 --kg 1700 --view side,top --out /tmp/x.jpg` (also push, turn, follow, cover, clips).

## Sites
- `content/sites.js`: base placement, slots (piece, position in the base's space, reach). `reach` is measured from the piece's nearer end: dragged in backwards, the player stands between the stone and the socket.
- Service `build`: `sites.get('shrine')` has `{slots, done, locked}`. A mode sets `locked` to a text to refuse pieces; the prompt shows it. The hunt (`content/hunts.js` `build`) keeps the shrine locked until every islander is dead; finishing it wins.
- A site opens only in a level that holds **all** its pieces. `shrine` and `broken` both stand on `ruins/yoni`; without this every temple would show the ghosts of both. `crystal` has its own `sacred/crystal_seat`.
- `after: '<slot>'` makes a slot wait for the one under it. The broken lingam (`sacred/lingam_base`, `_middle`, `_top`) is three models of the kit `sacred`, each with its own foot at y 0 and baked break faces.
- Once open, a beam of gold light stands over the needed piece, seen from anywhere through anything, and over the slot while the piece is dragged ([dread](dread.md) draws it).
- Also a small gold glint floats over a piece still needed, visible within 7 m (`GLINT` in BuildView.js).
- Needed pieces can't be lost: `ruins/yoni` and `ruins/lingam` are `fixed` (the lingam also `loose`), and a piece that ends up in the sea returns to where it lay. The temple round the shrine can still be demolished.
- The lingam lies in the masonry yard beside the loaded pallet; the drag to the temple takes about 22 s without stops (`tests/shrine.mjs` walks it).

## Not done
Sounds, throwing, saving a finished site between sessions, enemies reacting to it.
