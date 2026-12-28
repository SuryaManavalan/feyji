---
title: The binding
type: concept
summary: The 35 s finale when the lingam is seated - the island's own meshes are drawn up into an endless hall, the stone forms out of it, three blows and a wave give the island back.
tags: [gameplay, audio, world, rendering]
code: [src/content/binding.js, src/render/dread/morph.js, src/render/dread/hall.glsl.js, src/gameplay/systems/BindingSystem.js, src/render/dread/world.glsl.js, src/render/dread/DreadView.js, src/content/cutscenes.js, src/render/crystal.js, tools/audio/dread.py]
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
| 11.6-14.7 | the stone breaks out of its skin (`form`) |
| 15, 17.4 | blows: a ring runs out, the place near the stone is real again, then it pushes back |
| 20.2 | third blow: the entity, hanging on the stone, is wound down into it |
| 21.3 | `binding.turn`: the wave. The skin goes first, the trees under it are still stretched, then they sink back; the camera rises behind the wave |
| 32.3 | back down where it began, into the player's camera; 33.5 `binding.end`, then the end panel |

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
