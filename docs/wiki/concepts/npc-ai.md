---
title: NPC AI (perception, steering, behaviours)
type: concept
summary: NPC brains write the same Intent a player's controller does, so enemies move with the player's moveset; perception tests sight both ways (NPC eyes, player's screen) with raycasts; behaviours are small state machines.
tags: [ai, npc, gameplay]
code: [src/gameplay/ai/perception.js, src/gameplay/ai/steer.js, src/gameplay/ai/cover.js, src/gameplay/ai/behaviors/scared.js, src/gameplay/ai/index.js, src/gameplay/systems/PerceptionSystem.js, src/gameplay/systems/NpcBrainSystem.js, src/debug/NpcDebugView.js]
tests: [tests/npc.mjs]
related: [../reference/slingshot.md]
status: current
confidence: verified
updated: 2026-12-26
---

TL;DR: `spawnNpc(game, archetype, {brain, perception})` adds `npc`, `brain` and `perception`. Each step `PerceptionSystem` (10 Hz, staggered) updates what the NPC knows, then `NpcBrainSystem` runs its behaviour, which writes only its `Intent`. Movement, climbing and combat are the player's own code.

## Perception (both ways, one test)
`ai/perception.js`: a view is `{eye, dir, hfov, vfov, range}`. `sight(game, view, target)` checks three points on the target's capsule (head, chest, hips): in the view cone, and nothing in the world between (`physics.raycast`). Character capsules don't block sight.

| field | meaning |
|---|---|
| `sees`, `awareness` | NPC eyes (from the head along its facing, 150° x 110°, 35 m) see the player; awareness builds faster up close, fades slowly. Hearing: a moving player within 1.2 / 2.5 / 6 / 10 m (crouch / walk / run / sprint), through walls |
| `seen`, `watched` | the player sees it: on its screen (camera = `intent.aimOrigin/aimDir`, cone 84° x 54°, the camera's 80° hfov plus a margin) with a clear line. `watched` = how near the screen centre |
| `facingAway` | the player's look points over 110° away from the NPC, measured from the player's body (not the camera: right behind the character is in front of the camera's eye) |
| `dist` | flat distance, body to body |

## Steering (the player's moveset)
`ai/steer.js` `steer(game, id, goal, {speed, sprint, crouch, face})` sets heading (`aimYaw`) and `move`, holds sprint and crouch (brains use 'hold' modes), and checks the way ahead:
- a wall with a standable top in mantle range: keep going, press jump in reach. The mantle ability climbs, as for the player.
- 0.3 to 0.5 m (too high to step, too low to mantle): hop it.
- unclimbable, a drop over 3.5 m, or **water** (the level's `water` service `{level, wade}`): the first clear heading 35-140° off, sticking to one side.
- stuck (moved under 0.2 m in 0.5 s twice): jump, then a side detour.
Randomness is seeded per brain (`rand(nav)`), so runs repeat.

## Cover
`ai/cover.js` `findCover` scores 48 standing spots around the NPC: hidden from the player's view +8, distance gained, a straight run, high ground; passing the player is penalized. It skips spots in water or down a long drop.

## Scared islander (variant 1)
`behaviors/scared.js`: calm -> wary (crouched, frozen) -> flee (sprint to cover) -> hide -> stalk (creeps up behind a turned back) -> strike (one combo) -> flee. Being hit sends it fleeing from any state. Within `commit` (3.5 m) of a turned back it goes through with the strike, even if it shows at the bottom of the third-person screen.

## Watch it
`?debug=ai` labels each NPC: state, sees, seen (watched), awareness, back. `?npcs=N` (default 3) and `?npc=<archetype>` choose the spawns.

## Known gaps (2026-12-26)
- Character capsules don't collide with each other, so an NPC can walk through the player (perception measures flat distance so strikes still trigger at reach).
- No path planning: the steering is local. A goal behind a long unclimbable wall works by detours only.
- No health or death yet; a hit only makes it flee.
