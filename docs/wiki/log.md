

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
