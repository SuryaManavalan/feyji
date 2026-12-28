---
title: Sound and music
type: concept
summary: All sounds are rendered from code; hits climb a raga ladder, and layered music follows the situation.
tags: [audio, combat, world, pipeline]
code: [tools/audio/synth.py, tools/audio/music.py, tools/audio/world.py, src/audio/Music.js, src/audio/WorldSounds.js, src/audio/AmbienceSystem.js, src/audio/gait.js, tools/audio/build.py, tools/audio/lab.html, src/content/audio.js, src/audio/sfx.js, src/audio/AudioSystem.js]
tests: [tests/audio.mjs]
related: [voices.md, game-loop.md, destruction.md, dragging-and-building.md]
status: current
confidence: verified
updated: 2026-12-27
---

TL;DR: `npm run audio` renders everything with numpy into `public/audio/` (no samples, nothing to license). Listen at `/tools/audio/lab.html` on the dev server.

- **Reward ladder:** hits within 2.2 s of each other climb one rung each (13 rungs, raga Hamsadhwani on D: 0 2 4 7 11 semitones); the top pays out with `cascade`. `pop` = damaging scenery, `juicy` = a body hit or something breaking, `crit` = headshot. Being hurt resets it and has no reward in its sound.
- **Payoff timing:** `jackpot` lands 1.52 s in; it starts 0.23 s after `build.start` so it falls on the lingam seating (BuildSystem takes 1.75 s). Change one, change the other.
- **Music clips:** `music.py` holds the score as text (motifs, drum bars, bass roots). Every clip is 8 bars at 132 bpm plus a ringing tail and fits over any other: one raga, bass on Sa / Pa. A new variation is one line there and its name in `MOODS` (`content/audio.js`).
- **Playing them:** `Music.js` draws a clip per part every 8 bars (never one of the last two if it can), one melody at a time, with rests. It decodes clips as needed (6 MB each decoded, 14 kept).
- **Action music** follows an energy value, not blows: sprinting (about 9 s) or a real fight (4+ blows close together) brings it in, it rides at least 44 s and leaves at a phrase end. Drum fill, drums on a two-bar line, bass 2 bars later, pipe 4 bars later; `outro` winds down. The user asked for this: switching on each blow felt mechanical.
- **Each later island has its own raga:** the same motifs are degrees of a five-note scale, so `RAGAS` in `music.py` replays them (Suddha Dhanyasi, Sivaranjani, Bhupalam) as `<clip>_<island>`. All keep Sa and Pa, so the shared drums, `drone1` and bass fit; `drone2` and `low2` hold the first raga's major notes and are left out (tested). `moodsFor(id)` and `airFor(id)` pick by `hunt.spec.id`; the drowned temple has a dripping bed, the king's island wind and hardly a call.
- **Sounding real:** each stroke has its own seed (pitch, tone, decay, touch noise), timing is a few ms loose, strings and drums go through a body resonance, reeds and flute carry breath and a wandering pitch, then a court reverb and soft saturation.
- **Formats:** effects are FLAC (no encoder delay, so hits are instant); music is mp3, whose delay is the same for every clip.
- **Browser gate:** the context may start suspended, and not every key counts as a gesture (an Enter held through "Play again" reloading the page). `Sfx.wake` therefore retries on every input until it runs; trying once left the game silent after a restart.
- **Footsteps** (`WorldSounds.js`): steps are read off `Animator.phase` (0 = left mid-stance, advances with distance), `gait.js`: one sound per step at any speed or frame rate. Reading the ankle's height instead failed: the clips dip a foot mid-swing. The ground comes from the collider's material, else `surfaceAt` (`terrain.js`), else water below the sea level.
- **Materials:** `MATERIAL_SOUNDS` (`content/audio.js`) maps every entry of `materials.js` to a hit and a break set, a pitch and a footing. A new material needs a line there (tested). The climbing pop of the reward ladder plays on top, only for the player's own damaging blows; a blow that bounces off gives the bare material.
- **Places:** `sfx.playAt` pans, fades and dulls a sound by where it is from the camera.
- **Ambience** (`AmbienceSystem.js`): looped beds (jungle, waves by the shore, fires) and single calls every 5-14 s from around the player, silent during action music. Whistled calls sit on the music's raga. Loops are mp3 with 0.5 s of themselves at both ends; the loop points sit inside.
- The build checks onset, tuning, loudness and loop seams. Nobody but a person can say if it sounds good.

## Not done
Drag scrape, weapon swings, slingshot. Voices: [voices.md](voices.md).
