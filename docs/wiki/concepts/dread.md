---
title: The creeping dread
type: concept
summary: One hidden 0..1 value that swells now and then and lets go; birds, music, a footstep and the picture (patterns, visions) read it. Never shown to the player.
tags: [gameplay, audio, world]
code: [src/content/dread.js, src/gameplay/systems/DreadSystem.js, src/audio/DreadSounds.js, src/render/dread/DreadView.js, src/render/dread/entity.glsl.js, src/render/dread/world.glsl.js, tools/audio/dread.py, src/audio/AmbienceSystem.js, src/audio/Music.js]
tests: [tests/dread.mjs]
related: [sound.md, game-loop.md, ../sources/cosmic-horror-research.md, ../sources/psychedelic-spaces-research.md]
status: current
confidence: verified
updated: 2026-12-27
---

TL;DR: `DreadSystem` owns when, `content/dread.js` owns how much, views only read `services.dread.value`. Press **P** in the game for a strong test swell (`DREAD.test`; a fight doesn't end it). Why it exists and its tone: [cosmic horror](../../lore/themes/cosmic-horror.md); what comes next: [draft](../../lore/drafts/creeping-dread.md).

- **Floor:** 0 to 0.2 with the kills (not felt yet), 0.62 from the last kill until the shrine is done, then 0 for good ([the binding](the-binding.md)).
- **Swell:** creeps in over 4-8 s, stays 5-10 s, lets go over 10-18 s. Waits 45-85 s between, and one time in five nothing comes. The wait runs 2.5 times faster near `cannibal_camp` models; a kill may bring it early.
- **Never** starts in a fight, at a sprint, in a talk or when dead. A fight ends it in 2.5 s.
- **Trap:** H and J are debug keys that hit the player, and any damage counts as a fight. That is why the test key is P, not K beside them (2026-12-27).
- **Depth** (`trip`): patterns and visions scale from the first kill to the last. **Visions** come at the height of a swell, each fading in
  over 0.4 s and out over 1.3 s; `dread.vision` {power, seed} starts the sound. From the last kill on there are only seconds between swells. A fight ends them.
- **A kill** (`echo`): the patterns well up for a moment and drain, in a fight or not: about 5 s for the first kill, 21 s for the last, each longer than the one before; the music ignores it. About four kills in ten also show the entity whole
  (`DREAD.flash`; never more than two without, always at the last), held back until nobody is attacking.
- **Visions are rare** (`DREAD.cover`; the user, after playing: the overlay came far too often while looking for things, the surface patterns are good). At least 330 s between two, and none while
  a goal has to be found, in a fight, while carrying or building. `tests/dread.mjs` plays 47 minutes and fails when they cover too much: 0.94 % now, 13.7 % before. Patterns on surfaces don't follow this rule.
- **`felt(value)`** is what views use: 0 at the hunt's floor, 1 near the top.

| view | does |
|---|---|
| `AmbienceSystem` | calls stop, then the jungle bed; one call soon after it lets go |
| `Music.haunt` | everything leaves, the action music too, for the mood `dread` (clips from `tools/audio/dread.py`: a sinking ground, diminished and minor-major choirs, slack strings, the tunes with lowered third and fifth); the drone sags 38 cents. The melody is first to return |
| `DreadSounds` | a vision's sound; after a walk, one more footstep behind a player who stopped; once a swell |
| `DreadView` | one pass before `OutputPass`. The world: each pixel's surface point (from depth) is folded into mirrored hexagons and the picture read again there, so sand becomes patterns of its own sand; colours cycle through; the rim darkens. The entity: ray-marched into a small buffer, comes through where the pattern opens |

## Island by island
`dreadFor(hunt.spec.id)` lays `ISLANDS` over `DREAD`; the first island is `DREAD` itself, unchanged.

| island | new |
|---|---|
| `second` | comes sooner; `lean`: at the height of a swell the trees and plants 5-75 m off stretch and bend toward the player (`morph.js`) |
| `third` | higher swells; `hall`: a vision opens into the finale's hall for a moment |
| `king` | hardly a pause between swells; both stronger |

Only what stands still and cannot be bumped into bends: nothing within 5 m, and collision never moves.

## Invariants
- What the player must find is drawn last, over the visions, and the ground round it never folds: the beam on the lingam, then on the yoni once it is dragged
  (`renderer.beacon`, set by `BuildView`). A glow at the screen's side points to it when it is out of view. It shows with visions off too.
- No text, icon or hero line may mention it.
- Visions fade, at most one a second, no strobe, no full-screen saturated red (tested). Setting "Visions": full, soft, off.
- The hero stays mostly unfolded, so play stays readable.
- The composer's targets carry a depth texture for this; a new pass must not clear it before `DreadView`.
- The entity costs by pixels: quality sets its buffer (`dread` in `quality.js`), and it gets coarser by itself when frames run long. Its real GPU cost is unmeasured (headless has no GPU).
- A new moment is a new view reading the service; use `n` to do something once per swell.

## Not done
Watchers that turn, camp humming, the `Eat` prompt, the walk to the shrine, new dialogue. Whether it is creepy needs a player.
