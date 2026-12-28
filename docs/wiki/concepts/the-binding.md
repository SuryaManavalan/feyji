---
title: The binding
type: concept
summary: The 36 s finale when the lingam is seated - the island is drawn up into an endless hall round a stone that never changes; three blows, each a line of ash, a pillar of light, then quiet, kneeling and flowers.
tags: [gameplay, audio, world, rendering]
code: [src/content/binding.js, src/render/dread/morph.js, src/render/dread/hall.glsl.js, src/gameplay/systems/BindingSystem.js, src/render/dread/world.glsl.js, src/render/dread/DreadView.js, src/content/cutscenes.js, src/render/crystal.js, src/render/ShrineView.js, tools/audio/dread.py]
tests: [tests/binding.mjs, tests/shrine.mjs]
related: [dread.md, dragging-and-building.md, sound.md]
status: current
confidence: verified
updated: 2026-12-27
---

TL;DR: `content/binding.js` holds every time and curve, in seconds from the stone touching its seat. `BindingSystem` runs the clock (service `binding`, `t` null when idle). Press **L** in the game to see it now.

| s | |
|---|---|
| -1.75 | the stone is lifted; the camera eases out of the player's own view; the entity is over the picture for a breath |
| 0-8 | every mesh is drawn up onto the hall's surface (`morph`): nothing but the real sand, bark and stone at first |
| 4-9.6 | the skin climbs those same meshes from their feet, faces push out, then the hall fills what is between (`hall`) |
| 7-11.6 | the hall closes in on the little that stays real round the stone (`home`) |
| 11.6-14.7 | the stone kindles (`form`) and pushes the hall off |
| 15, 17.4 | blows: a ring runs out, a line of ash is drawn on the stone, the place near it is real again, then the hall pushes back |
| 17.6-20.6 | dark threads are drawn out of the hero, down under the stone (`leave`) |
| 20.2 | third blow, third line: the entity is flattened into a whirl and goes under the stone's foot (`lift`, `sink`) |
| 21.3 | `binding.turn`: the wave. The skin goes first, the trees under it are still stretched, then they sink back; the camera rises behind the wave |
| 21.7 | the light is a pillar without top or bottom (`pillar`) |
| 30.6 | flowers start to fall and stay; 30.8 the hero and whoever helped go down before the stone; the camera comes down to it, close |
| 33.8 | `binding.end`, then the end panel |

- **The stone never changes** (asked for by the user: no pattern on it, so that it is plainly the force that holds). `uIdol` and `uSeat` in `world.glsl.js` are its shape and its seat's
  (`SHAPE` in `binding.js`): no fold, hall, lace, beam or entity is drawn over them. People (`uSelf`, `uFolk`) are kept clear of it too.
- **Nothing stands before it:** `part` in `morph.js`: whatever is in a cone from the eye to the stone crumbles away in texel grains (not the ground, the floor or people). In there ink hulls and back faces go entirely, or
  the holes show a black wall. What stands within a few metres of the stone (by its instance origin) isn't bent: a temple in one piece got its floor tilted across the stone.
- **What it leaves** (`ShrineView.js`): lines laid on the stone's own shape by rays (`MARKS`), gold in the breaks of the stone that lay in pieces, flowers of the `finds` kit. Skipping leaves them all the same.
- **Places** (`PLACES`; cues `bind: 'gather' | 'kneel'`): set while the entity veils the picture. The hero has no kneeling clip: it is the crouch; and their idle is a fighter's, so until then they hold the last pose of `jump_land`.
- **One place, one move** (asked for by the user: cuts and a separate patch round the hero broke it). The camera is a curve through `KEYS`, cut into 0.15 s
  straight shots; `into` on a scene eases from the player's camera (`CutsceneCamera.enter`). The hall's floor is the ground the hero stands on (`DROP`), the
  pillars' feet run out flat round the stone (`SUNK`), and the pull grows with distance. No mask edge anywhere: skin takes over in patches.
- **Traps:** a thing must go to one pillar whole (instance origin), or it is torn into a slab between two. Low things in an aisle sink, or they hide
  the stone. Ground (MeshStandard) needs a fine grid: a 12-triangle box became a black slab.
- **Bent meshes** (`render/dread/morph.js`): one displacement in the vertex shader of all built-in materials, by replacing the chunk `project_vertex` and adding two uniforms to `ShaderLib`.
  three clones only its own types there, so a plain `{x,y,z,w}` is shared by every material. People and the stone keep their shape. Culling is off meanwhile.
- **The hall** (`hall.glsl.js`): ray-marched with the game's camera and metres, on the same 9 m grid, and mixed in by depth. One pillar; space repeats it.
- **Cost:** the hall is about a quarter of the entity's (36 against 151 ms at 461x259, software renderer). Baking the pillar into a 3D texture was no faster and was removed. Drawn at the quality preset's `dread` share of
  the screen, coarser by itself when frames run long, built ahead at `hunt.build`. **L** also prints the hall's real GPU time where the browser allows it.
- **Why three:** a tihai, the phrase played three times that ends a piece.
- **The wave** is a distance from the stone (`clear`) in `world.glsl.js`: inside it nothing folds. Sky counts as farther than all land, its top last.
- **Sound** is one file, `fx/binding`, with the same times written in `tools/audio/dread.py`; `tests/binding.mjs` checks that its hits fall on the blows. Music place `hush` keeps everything else silent. Change a time in both.
- **Shots** are in `binding.js` too (`BINDING_SCENE`); `cutscenes.js` only points to them.
- **Skipping** the scene ends it at once, or as soon as the stone has landed.
- **Visions off:** only the light is seen. Soft: the meshes bend, no entity and no hall.

## Any temple, any island
- `place(p, yaw)` lays the camera out from the stone's foot; the bent meshes and the hall turn with it (`uMorphC`, `uTurn`). The approach is -z in the site's own frame, about 25 m of it kept open. A yoni's yaw = approach + 180 (`FACING`).
- `HUES[hunt.spec.id]` colours the hall: blood and ember, moss and late sun, drowned blue and violet, then purple turning gold.
- **The last one** (`LAST`, on `king`): the same three blows, but the entity is not driven under the stone. The crystal lights (`glow`), the entity is drawn up into the sky (`lift`) and comes apart: event `spirit.gone`, also when skipped. Sound `fx/binding_last`. `bindingFor(id)` picks; `services.binding.spec` is the one running.
- **The crystal** (`sacred/crystal_lingam`, kit `assets/environment/sacred`): sculpted and baked like every kit, about 1.7 t, so four have to drag it. It stands in a seat of its own, `sacred/crystal_seat` (fixed, socket floor 0.968 m).
  Its weight is `vol` in `pieces.json` times the density of `crystal` in `materials.js`; overlapping parts are measured twice, so after changing the shape check `tests/shrine.mjs` ("the crystal takes four").
  Material `render/crystal.js`: `style.material: 'crystal'` in the spec. The baked roughness says what a pixel is: below 0.16 crystal (flaws inside, light at the core), 0.16-0.32 inlay and gems that light with `uGlow`, above that stone and metal. `DreadView.wake` raises the light as the stone nears its seat.

## Trap
A cutscene moves the camera after the player's camera has updated its matrices: call `camera.updateMatrixWorld()` before projecting anything to the screen, or it lands where the old view had it.

The chunk `clipping_planes_fragment` is also in the depth and distance shaders, which have no fog chunk: code put there needs its own `#ifdef`, or shadows silently stop working.
