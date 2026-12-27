---
title: Dialogue
type: concept
summary: Talks are data trees run by a simulation system through Intent; the panel, the voice and the gestures only show them.
tags: [ui, audio, gameplay]
code: [src/content/dialogue.js, src/gameplay/systems/DialogueSystem.js, src/ui/DialogueView.js, src/ui/dialogueText.js, src/gameplay/friends.js, src/content/crew.js]
tests: [tests/dialogue.mjs]
related: [voices.md, game-loop.md, ../reference/ship-crew.md]
status: current
confidence: verified
updated: 2026-12-27
---

TL;DR: write what someone says in `src/content/dialogue.js`, put them in the level with `{who, tree, position, facing}` (`people` of a hunt; the crew is `src/content/crew.js`). No code per person.

- **Tree:** `start` picks the first node whose condition holds; a node has `say` (one text or pages), effects, and `options` or `to`. Options can be conditional or used up (`once`).
- **Conditions and effects** are two tables in `DialogueSystem.js` (`CONDITIONS`: phase, killed, left, flag, not, hurt, low; `EFFECTS`: heal, ammo). A new kind is one line there.
- **Flags** (`set`) are global, so one person can react to what another told you.
- **Simulation and view:** the system knows pages and answers, not typing. `Intent.talk` ('next', `{choose}`, 'leave') is its only input; `DialogueView` decides whether a key hurries the voice or moves on.
- **While talking** the player's Intent is emptied before other systems read it, so the system has to run before them (main.js order). Being hurt breaks the talk off.
- **Camera:** profile `talk`; `clearSide` (`CameraSystem.js`) takes the shoulder that sees the speaker's face past posts. It only knows what has a collider.
- **Hands:** the weapon is put away for the talk and comes back after.
- **Voice:** each line is spoken by the archetype's own voice, and every line that could follow is rendered ahead.
- **Friends:** the `friend` tag means no damage, no knockback, no soft lock, no bars. They never get the `npc` tag: that one brings cannibal screams.
- **People take up room:** characters don't collide with each other in the physics; the talk system pushes the player out of whoever stands there.
- The test walks every tree: unreachable nodes, dead ends, unknown conditions, flags nobody sets, lines too long for the panel.

## How people talk
The user (2026-12-27): lines were too vague, all analogy. Say things outright: who, what, where, why. Every answer must answer its question; no riddles or
metaphors for the spirit, the cannibals or the shrine. Before the last kill the crew know only *that* there is a curse on it; after it Sattan explains the rule.
The hero has no opening line (`REMARKS` in `src/content/voices.js`): the user asked for it to go.
