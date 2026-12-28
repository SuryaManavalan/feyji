---
title: The campaign (plan for the one-hour game)
type: concept
status: current
summary: Four islands, about an hour - what is new on each, the story beats, who builds what, and the ids and events the parts share.
tags: [campaign, design, levels, story, enemies]
code: [src/content/voyage.js, src/content/hunts.js, src/content/story, src/world/levels, src/gameplay/systems/QuestSystem.js, src/gameplay/story.js, src/gameplay/systems/GuideSystem.js, src/gameplay/ai/ways.js, src/render/GuideView.js, src/ui/StoryHud.js, src/ui/storyText.js, src/gameplay/systems/CompanionSystem.js]
tests: [tests/islands.mjs, tests/story.mjs]
related: [title-and-voyage.md, game-loop.md, npc-ai.md, dragging-and-building.md, dread.md, the-binding.md]
updated: 2026-12-27
---

The user's goal (2026-12-27): an hour of play, 2-3 more islands on the mechanics we have, something new at every step, ending with the cannibal king and the
massive crystal lingam. Every weapon needs an enemy it is right for. A crew worth knowing, without overdoing it. Collectibles, coins, cosmetics, side things.
All names and story beats below are (proposed); canon is in `docs/lore/`.

## The islands
| id | min | what is new | goal | enemies | world |
|---|---|---|---|---|---|
| `island` | 12 | hunting, dragging, the curse | kill eight, set the lingam | scared islanders | green, day |
| `second` | 14 | they fight back: block and parry; felling trees; a rescue | fell a tree and lay it over the gorge; free Maran from the cage; kill them; the lingam, with Maran pulling | brute, swarmer | dense forest, a gorge, late sun |
| `night` | 12 | fire and dark: a flame that burns down, lamps to light | light five lamps, kill the one who puts them out, see the sun rise; the lingam | shades, the snuffer | black night, then morning |
| `third` | 16 | shields and darts; breaking walls; three pieces | the lingam is broken: win back its three pieces from three camps, in any order | shield, darter, mixed groups | drowned temple, rain-grey, shallow water |
| `king` | 14 | the king, in phases; the whole crew ashore | break into the great temple, kill the king, drag the crystal lingam while the spirit pulls at you | all, then the king | dusk, the island half taken by the spirit |

One new thing at a time: first alone and safe, then under pressure, then mixed with the old.

## The story, plainly
- **The hero:** Velan, a mason's child who became a soldier; knows how to move stone, and is the only one aboard who does.
- **1.** They learn the rule: whoever kills the last cannibal becomes the next, unless the shrine is rebuilt in time.
- **2.** Maran, tired of guarding the boat, goes ashore alone and is taken. You get him back. From here on he comes along.
- **3.** The last cannibal of the island is Ilango's brother. Sattan admits what he hid: fifty years ago his own captain struck the last blow, and is the king now.
- **4.** Sattan goes ashore for the first time in fifty years. The king dies by your hand, the spirit goes into you, and the crew drags the crystal lingam with you.
- **The song:** Sattan's rowing song runs through all five islands and is how Ponnan is known: [lore](../../lore/history/the-rowing-song.md). Each island also has one picture to remember: the red hands, the sunrise on the stone face, the lights on the water.
- **Nambi:** the food he cooks changes with what you bring him (pepper on the first island). His table is where the crew talk between islands.

## Who builds what
| part | session |
|---|---|
| islands, objectives, story, dialogue, cutscenes, chart, saved progress | "Blender jungle island environment assets" |
| fighting: enemy roles, block/parry, weapon balance, the king's fight | "In-browser Three.js game" |
| the spirit, the crystal lingam finale, coins, collectibles, cosmetics, music per island | "Project orientation" |

## How a story runs
- **Data:** `hunts.js` `story` (steps, see below; beats: `when` -> `do`), `intro` / `outro` scenes, `quarry.waves` (counted from the start, so a hunt can't be won before they came), `build.hold` (all but the last n pieces may be set while cannibals live).
- **Words:** `content/story/scenes.js` (`line()` frames and times a shot from who speaks), `content/story/talk.js` (trees `island.tree`, picked by `crew(S, without, island)`).
- **Lines called out in play** (`quest.line`) are spoken and shown low on the screen (`ui/Captions.js`). A shot can have `lights: true` (lotus lamps on the water, `render/StoryView.js`) and look at a level's `marks`; `gold: true` swings the fill light round so that the first sun falls on what the shot shows.
- **Kept between islands:** flags in `voyage.js` `KEPT` (`P.flags`) and Nambi's food (`P.fed`: 25 health an island), read and written in `main.js`.
- **Companions:** they carry weight but don't pull; `DragSystem` counts those within 9 m as hands before a grab, or nobody could start on the 1,690 kg crystal.
- **Gotchas:** a flat paving slab on a slope is a step that stops the player and the load; keep a temple's levelled site wider than its paved way. Walls that must hold need `climb: false` and something either side (a moat to below the sea).
  A player stuck in deep water is put back on the last dry ground after 6 s (`HuntSystem.ashore`).
- **The hero's idle is a low fighting stance** (head at 1.33 m): scenes frame them with `HERO` and `pitch`.
- **How long:** the bot (`npm run playtime`) needs about 42 minutes for fights, scenes and dragging, without exploring, talking, collecting or getting lost. The optional side goals add about 10 for the bot (`npm run test:sides`), the way round everything there is to find about 6, all the talk about 17 if heard out: well over an hour for somebody who does everything, about 40 minutes for somebody as quick as the bot who does the story only. Not yet timed with a person.
- Test: `npm run test:islands [-- second|third|king]` plays each story headless, dragging included.

## What to do now (`quest` service, `story.js`, `StoryHud`, `GuideSystem`)
The user was often lost (`PLAYTEST.md` 2-5): kill counts cut notes off, the big goal jumped in between steps, half the steps had no place.
- **One source:** `services.quest`: `step`, `text`, `goal` (the island's, small), `places`, `at` (only a place that stays put; null while hunting), `progress`, `held`, `seek` (something has to be found), `hint`. The HUD, the light, the ring and the dread read it. Nothing else may decide what the player should do.
- **A step** is an order: verb, thing, where. `go` says what it is about (`level`, `side`, `lamp`, `piece`, `kill`), so words and place follow the world: the next dark lamp whatever the order, the stone until it is held, then the temple (`bring`), a side goal while it is on (`during`, `back`). The stone is the last step too (`stone`).
- **Order:** steps whose end has come early are passed over. The HUD ticks a finished one off for 1.7 s. `Notes`: one at a time, for as long as they take to read; "n left" shows only when nothing else does; only death breaks in. Captions of the crew are low in the middle (`Captions.js`).
- **The light:** 40 s (`lost` in a step) without getting 6 m nearer along the way, and a streak runs 26 m of it, again and again, until the player is there or 28 m on. Not in a fight, scene, talk or side goal.
- **Ways** (`ai/ways.js`): a grid of 0.8 m with several floors, spread outward from the goal, 40 places a step; paths are cheaper. What breaks or falls makes it look again there. The islanders still steer by sight.
- **The ring:** one look for whatever the step is about, from 19 m. Hunted people get it only when three or fewer are left.
- **Counts:** `hunt.total` holds everybody from the start: spots, `quarry.waves`, and those that a side goal with `story: true` calls. Each of those comes once: lose the goal and the living stay, the dead stay dead, the next try goes on. `here` in a condition counts only who has come; `left` counts all.
- **Gotchas:** the maul is key 7. Emitting `side.done` by hand (tests, bots) needs the real spec, so that those who never came are struck off. Never call `build.loose()` or `scenery.placements()` every step: they copy the whole level.
- Test: `npm run test:story [-- id]` plays each island in the order the screen asks, walks every way, and checks words, counts and notes; `LOG=1` prints all that is shown.

## The dark island (`night`; `FireSystem`, `FireView`, `ai/behaviors/shade.js`)
- Between the second and the drowned island (ids stay: `third` is now the fourth in order). Nambi's chapter. A flame in the hand burns down (`hunts.js` `fires`), any fire or Nambi's embers light it again, E lights a lamp.
- `cannibal_shade`: a fifth of the damage in the dark (`toughness.dark`), waits outside the light, rushes a carried flame but never a lamp; a flame at 2.7 m or a lamp lit beside it blinds it. `cannibal_snuffer`: puts lamps out one by one; heavy damage while he is at it stops him.
- Him dead and all five lit: flag `dawn`. The sun comes up (level `dawn`, service `daylight`), the shades' brains change to `scared`: spear and sling again.
- The service `fires` exists only after `hunt.start`, which comes when every enemy has loaded.

## Side goals (`content/sides.js`, `SideSystem`, `SideView`, `SideHud`)
- Nineteen. Three belong to the story (`story: true`; `build.needs` and a quest step wait for them): the fire on the second island, Maran's prayer on the third, the king's drum. The rest are optional: a flag on the ground, E to start. Kinds: `race`, `bells` (slingshot), `carry` (drag stones), `waves` (a drum), `guard` (hold a circle). The kinds come in one after the other: fighting ones from the second island, guarding under pressure from the third.
- Coins, half as much again when fast, 40 more for all of an island; kept under their id in the purse's `found`. The enemies they call aren't quarry, except those of the story's.
- `HP=100 node tests/sides.mjs` plays them at a player's real health (the bot is clumsy; it wins all but the third island's drum at the first try). Health comes back when a wave is dead.
- New ones are entries in the table; `tests/sides.mjs` has a bot play each on its real island, so a bell behind a tree or a ring in the sea is found there.

## Shared names
- Archetypes: `cannibal_brute`, `cannibal_swarmer`, `cannibal_shield`, `cannibal_darter`, `cannibal_king`. An unregistered one falls back to the hunt's default.
- `services.hunt.spec.id` is the island. Progress: `src/platform/progress.js`; the purse is `P.purse {coins, owned, worn, found}`.
- Heavy jobs one at a time: `flock /tmp/feyji-heavy.lock nice -n 19 <command>`.
