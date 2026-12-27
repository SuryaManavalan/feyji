---
title: Voices and dialogue sound
type: concept
summary: Spoken lines are synthesized from their text at runtime, with consonants, an accent per people, and text that follows the voice.
tags: [audio, combat]
code: [src/audio/voice/synth.js, src/audio/voice/phones.js, src/audio/voice/text.js, src/audio/voice/accents.js, src/audio/voice/speak.js, src/audio/voice/cries.js, src/audio/voice/Voices.js, src/audio/voice/VoiceSystem.js, src/content/voices.js, src/ui/SpeechView.js, tools/audio/voices.html]
tests: [tests/voices.mjs]
related: [sound.md, game-loop.md]
status: current
confidence: verified
updated: 2026-12-26
---

TL;DR: `game.services.voices.say(text, voice, {id, point})` speaks any line; nothing is recorded or downloaded. Listen and tune at `/tools/audio/voices.html` on the dev server. A new character's voice is one line in `src/content/voices.js`.

- **Chain:** text → sounds (`text.js`) → accent rules (`accents.js`) → timing, melody, mouth movement (`speak.js`) → samples (`synth.js`, after Klatt 1980). Plain JS, tested headless; in the browser it runs in a worker.
- **Consonants that don't click:** a noise puff alone sounds like percussion. Most of a consonant is how it bends the resonances of the vowels beside it, so whole phrases are rendered in one go and each consonant has a place (`f`, `pull`) its neighbours start from. Bursts are kept quieter than the vowel (tested).
- **Text and voice can't drift:** the score yields `marks` (time, letter) and `Line.letters()` reads them on the audio clock. Without sound the line types itself out on the wall clock. `Line.finish()` is the skip button.
- **Mumble or clear:** `clear` under 0.75 keeps vowels, syllable openers and closing nasals and liquids only.
- **Spelling:** English letter-to-sound rules plus `WORDS` for exceptions. A word that sounds wrong gets an entry there.
- **In the game:** `CALLS` (cannibals notice, attack, lose you), `PAIN` and `CRIES` (hit, killed, laughing it off) and `REMARKS` (the hero, on events). Cannibal lines are an invented tongue; keep real languages out of it.
- **Cries** (`cries.js`): 15 kinds as ranges (length, pitch path, vowels, grit, laugh beats); a seed picks inside them, so each is new. `Voices.cry(mood, voice)` keeps two ready per mood and voice so a scream starts with the blow, and never plays a kind twice running.
- **Rasp:** `rasp` (voice) and `grit` (per moment) add uneven and alternating pulses, a 45-90 Hz growl and air. The first version sounded rough in the numbers of a moving phrase but measured nearly clean on a held note; the test now uses a held note.
- **Dead NPCs have no `brain`** when `death` is emitted (HealthSystem removes it first): ask for the `npc` tag.

## Accents
Drawn from descriptions of the languages, not from imitations of anyone's English.

| | rests on |
|---|---|
| `tamil` | retroflex t d, dental th, no aspiration, single stops soften between vowels and double ones are held, long and short vowels, tapped or rolled r; pitch low on a word's first syllable and rising to its end ([phonology](https://en.wikipedia.org/wiki/Tamil_phonology), [Keane on intonation](https://linguistics.ucla.edu/people/jun/Workshop2007ICPhS/Papers/Keane_handout.pdf), [Wiltshire and Harnsberger](https://slam.lin.ufl.edu/wp-content/uploads/sites/106/2020/01/2006-Wiltshire-and-Harnsberger-WE.pdf)) |
| `islander` (the civilized islanders, for later levels: `islander_man`, `_woman`, `_elder`) | six plain vowels, no reduction, f v th become p b t d, final stops swallowed, clusters thinned, even beat, level pitch with a rise and fall over the last two syllables ([Malay phonology](https://en.wikipedia.org/wiki/Malay_phonology), [Standard Malay of Brunei](https://doi.org/10.1017/S002510031100017X)) |

`cannibal` is invented: islander sounds, h scraped in the throat, always rolled r, and a melody that leaps and swoops per word (`lurch` also rushes some words and drags others). The user wants the cannibals raspy and theatrical, and the islander accent kept for civilized Southeast Asians.

Judgement calls, not sourced: the exact retroflex resonances, the closing "u" after a final stop and the y / v glides before vowels in `tamil`, the nasal before voiced stops and the echo vowel in `islander`, all melody sizes in semitones. Vowel numbers are Klatt's American ones, adjusted by hand.

Tests measure pitch, resonances and loudness. Whether it sounds good needs a listener.
