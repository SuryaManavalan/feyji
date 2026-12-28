---
title: NPC AI (perception, steering, behaviours)
type: concept
summary: NPC brains write the same Intent a player's controller does, so enemies move with the player's moveset; sight is a scalar (solid blocks, foliage dims); NPCs guess whether they're seen from the player's gaze, never the screen; the scared islander hides, scurries, stalks cover to cover and ambushes.
tags: [ai, npc, gameplay]
code: [src/gameplay/systems/CompanionSystem.js, src/gameplay/companions/follow.js, src/gameplay/companions/cover.js, src/gameplay/companions/walk.js, src/gameplay/ai/edge.js, src/world/foliage.js, src/content/foliage.js, src/gameplay/ai/perception.js, src/gameplay/ai/steer.js, src/gameplay/ai/cover.js, src/gameplay/ai/behaviors/scared.js, src/gameplay/ai/index.js, src/gameplay/systems/PerceptionSystem.js, src/gameplay/systems/NpcBrainSystem.js, src/debug/NpcDebugView.js]
tests: [tests/npc.mjs, tests/crew.mjs]
related: [../sources/melee-combat-research.md, ../reference/slingshot.md]
status: current
confidence: verified
updated: 2026-12-26
---

TL;DR: `spawnNpc(game, archetype, {brain, perception})` adds `npc`, `brain` and `perception`. Each step `PerceptionSystem` (10 Hz, staggered) updates what the NPC knows, then `NpcBrainSystem` runs its behaviour, which writes only its `Intent`. Movement, climbing and combat are the player's own code.

## Perception (both ways, one test)
`ai/perception.js`: a view is `{eye, dir, hfov, vfov, range}`. `sight(game, view, target)` checks three points on the target's capsule (head, chest, hips) in the view cone, and returns the mean **clarity** of the lines to them: 0 if something solid is between (`physics.raycast`), otherwise what foliage lets through. Character capsules don't block sight.

**Foliage** (`world/foliage.js`, the `foliage` service): walk-through plants have no colliders, so leafy scenery becomes ellipsoid volumes. A line straight through the middle of one keeps `1 - opacity` of its clarity; other chords keep `exp(-sigma * length)`, and volumes multiply. Opacity per model is content (`content/foliage.js`: bush 0.95, fern 0.6, grass 0.4, bamboo base, palm leaves...). The volumes are built from the scenery placements, and broken ones drop out. Crouching in a bush hides you: the body samples drop into it.

**Concealment** `{value}` on every mover (players too, 2 Hz): how hidden it is from whoever looks, i.e. the share of its body hidden from eyes 8 m away, averaged over 8 directions. The HUD shows the player's value ("hidden 70%") from 25%.

| field | meaning |
|---|---|
| `sees`, `awareness` | NPC eyes (from the head along its facing, 150° x 110°, 35 m) see the player; awareness builds faster up close, fades slowly. Hearing: a moving player within 1.2 / 2.5 / 9 / 13 m (crouch / walk / run / sprint), through walls |
| `seen`, `watched` | **ground truth, for the debug view and tests only**: on the player's screen (camera cone 84° x 54°) and how centred. Brains must not use it: knowing the frustum made them uncannily good at dodging the player's view (user feedback, 2026-12-26) |
| `thinksSeen` | what the NPC *believes* instead: readable only while it sees the player itself. Gaze (the player's look within 10° = at it, past 32° = not) x `exposure`, lagging 0.6 s and misjudged by up to ±0.12; out of sight it holds and ebbs. `safeFor` = seconds since it last felt seen. Tuning: `perception.gaze` |
| `exposure` | how visible it would be if the player looked its way: clarity of its body from the player's head, with no cone. This is how good its hiding spot is |
| `facingAway` | the player's look points over 110° away, read off its body (not the camera: right behind the character is in front of the camera's eye) when the NPC last saw or heard it |
| `dist` | flat distance, body to body |

## Steering (the player's moveset)
`ai/steer.js` `steer(game, id, goal, {speed, sprint, crouch, face})` sets heading (`aimYaw`) and `move`, holds sprint and crouch (brains use 'hold' modes), and checks the way ahead:
- a wall with a standable top in mantle range: keep going, press jump in reach. The mantle ability climbs, as for the player.
- 0.3 to 0.5 m (too high to step, too low to mantle): hop it.
- unclimbable, a drop over 3.5 m, or **water** (the level's `water` service `{level, wade}`): the first clear heading 35-140° off, sticking to one side.
- stuck (moved under 0.2 m in 0.5 s twice): jump, then a side detour.
Randomness is seeded per brain (`rand(nav)`), so runs repeat.

## Cover
`ai/cover.js` `findCover(game, id, threatView, {mode})` tries three kinds of spot: inside nearby foliage volumes, on the far side of solid scenery (from `scenery.placements()` colliders) from the player, and a ring of open spots as a fallback. Each is scored by how hidden a crouched body there would be (x10), minus distance travelled. Mode `away` (scurry) adds a little for distance gained, so the nearest good cover wins over the farthest. Mode `toward` (stalking) picks the next cover that closes at least 1.5 m. It skips spots in water, too high, or down a long drop.

## Scared islander (variant 1)
`behaviors/scared.js` (asked for: "not just running around like ants"):
- **calm:** stands, potters; a glimpse or sound stops it to look.
- **wary:** frozen, crouched.
- **scurry:** when chased (the player is heard or seen closing in within 14 m) or watched up close, it **runs**. It goes to escape points (`findCover` mode `flee`: distance gained first) and re-picks them before it arrives, so it never ducks into a bush mid-chase. While it's running, footsteps behind it keep it running. Once no one has chased or watched it for `settle` (1.5 s), it dashes to the best hiding spot. Asked for: hiding in bushes while being chased looked unnatural.
- **hide:** crouched and still, watching.
- **stalk:** cover to cover toward a turned back, pausing 0.6-1.6 s in each.
- **attack:** rushes the back for one combo, then scurries off.

From hide it leaves only when it believes it's spotted, when its spot no longer hides it while the player looks its way, or, after `courage` s feeling safe, by chance (`boldness`) to stalk. It also ambushes a player who passes close with their back turned. Fear (set by being spotted or hit) ebbs slowly, so it doesn't settle back to calm right away. Being hit sends it scurrying from any state, **slowed**: `hurtSlow` (default `HURT_SLOW` in `ai/index.js`: speed x0.35 for 3 s, easing back over the last 1 s, restarted by each hit; archetype `hurtSlow` or spawn opts override) is applied by `HitReactionSystem`, and `MovementSystem` scales speed by it, so a wounded enemy can be run down. Any character whose tuning has `hurtSlow` gets it; players don't by default. Within `commit` (3.5 m) of a turned back it goes through with the attack.

## The crew who come along (`CompanionSystem`, `gameplay/companions/`)
One thing at a time: **carry** ([dragging](dragging-and-building.md)), **cover**, **follow**. Numbers: `COMPANION` in tuning.js. Test: `npm run test:crew`.
- **Follow:** everybody has a place 3.4 to 6.8 m back *along the way the player came* (`Trail`, a crumb every 0.8 m) and off to a side; the side is dropped where it can't be stood on (the tree over the gorge). They go to the newest crumb they can reach straight, set off late and stop early, and step aside for a player who walks or swings toward them. Speed is any speed: `mover.load` with a full stick.
- The trail stops while the player is in a pit or the sea: they wait at the edge. Lost (32 m, 7 s out of touch, down a pit, or walking on the spot for 2.5 s) they turn up on the trail, out of sight.
- **Cover:** a fight = an enemy within 13 m that is fighting, or a blow in the last 4 s. Each runs to a `findCover` spot of its own, crouches and rises for a look every few seconds; 3 s after the fight they come back.
- A scene takes the `companion` component off: `CompanionSystem` clears `mover.tow` of whoever lost it, or they would slide on.

## Watch it
`?debug=ai` labels each NPC: state, sees, thinks seen (really on screen / centred), exposed, hidden, awareness, back. The label is red when it believes it's spotted, and yellow when it's on screen but doesn't know it. `?npcs=N` (default 3) and `?npc=<archetype>` choose the spawns.

## Known gaps (2026-12-26)
- Character capsules don't collide with each other, so an NPC can walk through the player (perception measures flat distance so strikes still trigger at reach).
- No path planning: the steering is local. A goal behind a long unclimbable wall works by detours only.
- No health or death yet; a hit makes it flee, slowed.

## Fighters (`ai/behaviors/fighter.js`)
calm → chase → circle → attack → recover. At most `crowd` attack at once; the rest hold the ring. Every attack is announced: still and crouched for `windup` s (`npc.windup`, an orange glow), and followed by an opening (`npc.open`).
What each weapon does to whom is data on the archetype, `toughness` {mul per weapon, open, heavy: 'push', push (m)}, read by HealthSystem and HitReactionSystem; `damage` events carry `weapon`.

| enemy | what works | why |
|---|---|---|
| `cannibal_swarmer` | sword, axe | `melee.sweep` goes on through everybody else in front |
| `cannibal_brute` | mace, maul | a heavy blow shoves it back and breaks its swing; blades do half; open after a swing it takes 1.8x |
| `cannibal_shield` | axe, maul, mace, a parry | blades and stones stop at a raised shield; the axe needs two blows for it, the maul one, the mace knocks it aside |
| `cannibal_darter` | slingshot, or run at it | keeps away; a hit spoils its shot; a step aside in the last 0.25 s dodges |
| `cannibal_king` | patience | `phases` (share of health): swings; then calls a pack; then charges. `toughness.again`: he can be shoved only every 5 s |
| `cannibal_islander` (scared) | spear, slingshot | reach |

- NPCs don't hurt or lock on to each other (CombatSystem).
- `node tests/enemies.mjs --table`: how long a plain bot takes, and what it suffers, with every weapon.

## Guard (`GuardSystem`)
- Hold F (B on a gamepad): blows from the front do 15 %, cost stamina; without stamina the guard breaks. Raised at most 0.24 s before the blow: a parry, no harm, and the attacker stands open for 2 s.
- It listens to `damage` before HealthSystem and changes the event, so it must be added first. Same component on enemies (`guard` on the archetype).
- `GuardView` places the shield; the arm follows it by IK (`procedural.reach` with one hand). No clip needed.

## Traps
- An NPC's Intent stays as it was when its brain stops: scenes must clear it, or it runs on (NpcBrainSystem does).
- Whoever ends up in deep water could make a hunt impossible to finish: small ones drown, big ones are put back (`HuntSystem.drown`).
- Letting go of `fire` shoots a drawn ranged weapon. To spoil a shot, cancel the draw (`ranged.flinch`).
- `npm run playtime`: a bot plays all four islands with live enemies; it finds fights that cannot be won or finished.

## Edges
- `ai/edge.js` runs after every behaviour (islanders and crew): it feels for a drop in eight directions (every 4th step), takes out the part of the movement that leads over and shies back a little. Looking only straight ahead isn't enough: they go along a crumbling rim and slip off it. Being knocked over an edge still works.
- A gorge people can fall into needs a floor shallow enough to stand in (above the water's `wade`), a way out (`terrain.js` `ramps`), and `pit` in the level, so a stranded enemy goes back where it came from and the hunt can be finished.
