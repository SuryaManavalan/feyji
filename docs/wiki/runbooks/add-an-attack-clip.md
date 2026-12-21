---
title: Add an attack clip
type: runbook
summary: From a free KinemIQ clip to a strike that lands on the crosshair: search, download, trace, define, bake, verify.
tags: [animation, combat, pipeline]
code: [tools/kinemiq/kinemiq.mjs, tools/blender/clip_trace.py, tools/blender/lib/anim/clips.py, tools/blender/lib/anim/library.py, assets/characters/chola_warrior/spec.py, src/content/items.js]
tests: [tests/assets.mjs, tests/movement-combos.mjs, tools/audit/strike-aim.mjs]
related: [intake-kinemiq-clip.md, audit-animation.md, ../concepts/strike-aim.md, ../reference/clip-spec-options.md]
status: current
confidence: verified
updated: 2026-12-21
---

TL;DR: search → download (free only) → `npm run trace` to pick trim + hit → `clips.py` entry → spec `ANIMS`/grip motion → rig + export → `npm test` → filmstrip by eye → `npm run audit:strikes`.

## Steps
### 1. Trace the source
```
npm run trace -- "$(wslpath -w assets/anims/src/<File>.glb)" --from 0 --to 3 --step 0.03
```
Read: which window is one strike (`trim`); the hit candidates (hand-speed peak / blade-front max / reach max); pelvis height (a deep dip = crouched strike; consider `upper=True`). Watch for the direction you want (x + = the character's LEFT; forehand = right→left for a right hand).

### 2. Define the clip
`tools/blender/lib/anim/clips.py`: `CLIP_X = dict(source='File', trim=(a, b), ground='offset', oneshot=True, ...)` with `track=True` (weapon clips; `hit='front'` if the hand peaks before the blade crosses) or `reach='hand_r'|'hand_l'` (punches); `root_motion=True` for lunges. Register in `library.CYCLES`. Options: [clip spec options](../reference/clip-spec-options.md).

### 3. Wire it to the character and item
- `assets/characters/<name>/spec.py`: add the cycle to `ANIMS`; per grip, `grips[grip]['motion'][cycle] = {'cycle': 'attack_x'}` and an IK hold (`_track()` for weapon clips).
- `src/content/items.js`: `melee.combo` order, `contactAt`, `tolerance`, `recover`.

### 4. Build
```
npm run -s char -- <name> rig && npm run -s char -- <name> export
```

## Verify
```
npm test                                  # asset contract + 71 movement/combat cases: 0 failures
npm run film -- --weapon sword --action spam --view side --out /tmp/combo.png   # look at it
npm run audit:strikes -- --weapons sword  # PASS: mean <= 4°, max <= 9°
```
Judge the filmstrip by eye: does it read as the motion you meant? (A clip played in reverse reads as reversed: [gotcha](../gotchas/reversed-clip-reads-as-reversed.md).)

## If it fails
[glb-clips-play-slow](../gotchas/glb-clips-play-slow.md) · [short-strike-faded-before-hit](../gotchas/short-strike-faded-before-hit.md) · [strike-pitch-follows-the-stance](../gotchas/strike-pitch-follows-the-stance.md) · [chained-strike-clock-offset](../gotchas/chained-strike-clock-offset.md)
