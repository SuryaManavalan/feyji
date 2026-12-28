

## [2026-12-26] ingest | Game loop: the hunt, health, hit feedback
[Game loop](concepts/game-loop.md): health on every character (HealthSystem: damage, death, regen, corpses), a
hunt mode from content (arrive on the beach, kill 8 islanders, respawn), and hit feedback (blood burst, flash,
camera kick and shake, hitmarker, damage numbers, health bars, vignette). Browser checks: drive the audit harness
with step(), since it stops the loop.

## [2026-12-26] ingest | Dragging and the shrine
[Dragging and building](concepts/dragging-and-building.md): empty hands + hold fire drags loose things; the lingam from
the masonry yard set into the temple's yoni (was `ruins/pedestal`) finishes the shrine (`build.complete`).

## [2026-12-26] ingest | Sound and music
[Sound](concepts/sound.md): sounds rendered from code, a rising reward ladder, layered music that follows the situation.

## [2026-12-26] ingest | Footsteps, materials, ambience
[Sound](concepts/sound.md): steps from the gait phase, hit and break sounds per material, jungle beds and calls.

## [2026-12-26] ingest | The ship at the landing
[Chola galley](reference/chola-galley.md): a boardable peacock ship from a parametric hull and function surfaces; new kit
`ship`, part file `landing.js`.

## [2026-12-26] ingest | Voices, and the ship where you arrive
[Voices](concepts/voices.md): lines are synthesized from text with consonants and accents. Cannibals have their own raspy accent, screams and laughs. The hunt starts at `HUNTS.island.start`,
not at the level spawn: the [ship](reference/chola-galley.md) stood 48 m from it, out of sight, and now stands beside it.

## [2026-12-27] ingest | The crew, and talking to them
[Dialogue](concepts/dialogue.md): data trees, a simulation system driven through Intent, a voiced panel. [Ship's crew](reference/ship-crew.md):
four sailors from shared parts for everyday people (`tools/charkit/people.py`: skin tones, soft bodies, veshti, turban, beard).

## [2026-12-27] ingest | Lore base, cosmic horror research
[docs/lore](../lore/index.md): world canon, kept apart from this wiki, with its own lint (`tools/wiki/lore.py`).
[Cosmic horror research](sources/cosmic-horror-research.md).

## [2026-12-27] ingest | The creeping dread
[Dread](concepts/dread.md): a hidden value that swells and lets go; birds, drone, one extra footstep, screen edges.

## [2026-12-27] ingest | Acting clips, the cook below deck
[Ship's crew](reference/ship-crew.md): Mixamo talk and idle clips on two of the crew; the talk camera follows the speaker's real head height.

## [2026-12-27] ingest | The dread as a trip
[Dread](concepts/dread.md): the world folds into patterns of itself, visions of a ray-marched entity, its own diminished music. [Research](sources/psychedelic-spaces-research.md).

## [2026-12-27] ingest | Cutscenes
[Cutscenes](concepts/cutscenes.md): shots and cues as data, a clock, a camera and a view; the arrival opens the hunt. Mocap talking for all four of the crew.

## [2026-12-27] ingest | The binding
[The binding](concepts/the-binding.md): the finale when the lingam is seated, on the cutscene system. Kills hold the patterns longer toward the last.

## [2026-12-27] ingest | Title, chart and restarting
[Title and voyage](concepts/title-and-voyage.md): the ship at sea as the start screen, a chart to pick the island, returning to it after a hunt, progress kept in the browser.

## [2026-12-27] ingest | Coins, wearables, and the spirit across the campaign
[Collecting and wearing](concepts/collecting-and-wearing.md): new. [Dread](concepts/dread.md), [the binding](concepts/the-binding.md), [sound](concepts/sound.md) and [building sites](concepts/dragging-and-building.md): what changes island by island, the last binding, the broken and the crystal lingam.

## [2026-12-27] ingest | Three more islands and their story
[Campaign](concepts/campaign.md): levels, goals, companions, scenes and talk per island, what is kept between them, and the traps found while playing them headless.

## [2026-12-27] ingest | Enemies that fight
[NPC AI](concepts/npc-ai.md): the fighter behaviour, the pack and the big one, and what each weapon does to them.

## [2026-12-27] ingest | Guard, parry, shields, darts and the king
[NPC AI](concepts/npc-ai.md): the rest of the enemies, the guard, traps. [Research](sources/melee-combat-research.md). A bot that plays the campaign: `npm run playtime`.

## [2026-12-27] ingest | Side goals
[Campaign](concepts/campaign.md): fifteen optional goals of five kinds, and what the hour is made of.

## [2026-12-27] ingest | The dark island
[Campaign](concepts/campaign.md): a fifth island with its own rule (fire and dark), two enemies, a sunrise.

## [2026-12-27] ingest | Edges and gorges
[NPC AI](concepts/npc-ai.md): from the first playthrough: islanders ran into the gorge and drowned; now they keep off edges, and there are ways up.

## [2026-12-27] ingest | The crystal, the finds, the song, fewer visions
[The binding](concepts/the-binding.md), [collecting](concepts/collecting-and-wearing.md), [campaign](concepts/campaign.md), [dread](concepts/dread.md): the crystal lingam, its seat and everything found or
worn are baked models now; the shop draws its pictures from them; a song runs through the story; the vision over the screen is rare and never comes while something has to be found.

## [2026-12-27] ingest | The crew: no T-poses, loose following, cover, carrying together
[Dragging](concepts/dragging-and-building.md), [NPC AI](concepts/npc-ai.md), [animation layering](concepts/animation-layering.md), [crew](reference/ship-crew.md), [clip pipeline](pipelines/anim-clip-pipeline.md): from the
second playthrough. Missing clips showed the bind pose; helpers only counted as hands and shoved the player.

## [2026-12-27] ingest | Every island has its own growth and ground
[Environment rendering](concepts/environment-rendering.md), [change the island](runbooks/change-the-island.md), [models](reference/environment-models.md): five `flora_*` kits on a second leaf atlas,
planting as data in `island/biomes.js`, painted ground per biome. `npm run pieces` gives a felling line to every model whose rule says `fell`, not only to the kit `trees`.

## [2026-12-27] ingest | What to do now
[The campaign](concepts/campaign.md): second playthrough: the user was lost. One service holds the current step, its place and words; the guide light, the ring, notes that wait their turn,
and islanders called by the story counted from the start. `npm run test:story` plays and walks every step.

## [2026-12-27] ingest | Hit-stop, faster ground, and research on making it better
[Game loop](concepts/game-loop.md): hit-stop (poses only). `terrain.js` remembers its noise corners and avoids `Math.hypot`: the ground builds in half the time, unchanged. Research with
sources and a list of what to do next: `reports/Making it better: tools, feel and first minutes.md`.

## [2026-12-27] ingest | Building fast, and faster physics
[Build many models fast](runbooks/build-many-models-fast.md): queue, graphics-card pictures, black bakes. [Physics broadphase](concepts/physics-broadphase.md): each
character gathers its neighbours once a step.

## [2026-12-27] ingest | Ctrl + Shift + W
[Gotcha](gotchas/ctrl-shift-w-closes-the-game.md): slide + sprint + forward closed the browser before the king fell; the page asks first now, F11 makes it safe.

## [2026-12-27] ingest | The finale: an untouched stone
[The binding](concepts/the-binding.md): nothing covers or patterns the stone any more; ash lines with the blows, a pillar of light, kneeling and flowers at the end.

## [2026-12-27] ingest | Frame rate and lag spikes
[Performance](concepts/performance.md): shaders prepared behind the curtain, scenery culled by cells, sharpness that adapts, `npm run perf`. [Broadphase](concepts/physics-broadphase.md): a grid.
