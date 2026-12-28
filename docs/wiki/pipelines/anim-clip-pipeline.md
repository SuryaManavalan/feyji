---
title: Animation clip pipeline
type: pipeline
summary: Source GLB (KinemIQ, UE mannequin) -> retarget + sample -> bake with grip IK/holds -> GLB + meta (durations, events, root motion, contacts).
tags: [pipeline, animation, blender]
code: [tools/blender/lib/anim/clips.py, tools/blender/lib/anim/bake.py, tools/blender/lib/anim/library.py, tools/blender/lib/retarget.py, tools/blender/stages/export.py, assets/characters/chola_warrior/spec.py]
tests: [tests/assets.mjs]
related: [../reference/clip-spec-options.md, ../runbooks/add-an-attack-clip.md, character-export.md]
status: current
confidence: verified
updated: 2026-12-21
---

TL;DR: a clip is a dict in `clips.py` (`source`, `trim`, flags); `library.CYCLES` names it; a character's `spec.py` lists it in `ANIMS` and may swap it per grip (`grips[grip]['motion'][cycle] = {'cycle': other}`); `npm run char -- <name> rig` bakes, `export` writes the GLB + meta.

## Stages
| Step | Code | Notes |
|---|---|---|
| Import source | `retarget.Source` | UE mannequin names via `retarget.MAPS['ue_mannequin']`; carried props are detected (sword clips) |
| Sample | `clips.sample_source` | `trim` window, `reverse`, `speed`; root motion extraction; events: `lstep` (gaits), `takeoff`, `hit` (see options) |
| Bake | `bake.bake_cycle` | per grip variant (`clip@grip`): IK holds (`_hold`, `_hold_keys`, `_track`), arm damping; writes `events_`, `root_`, `upper_` props on the rig |
| Export | `stages/export.py:stage_export` | **scene fps set to 30** before glTF export; meta: durations, events, root_motion, contacts, upper_only, locomotion |

## Invariants
- `assets/anims/private` must be a real folder: Windows Blender doesn't follow a WSL symlink, and the rig stage then fails on the first clip from it.
- Keys are authored at `anim.DEFAULTS['fps']` (30). The glTF exporter converts frames to seconds at the scene rate ([gotcha](../gotchas/glb-clips-play-slow.md)).
- Contacts need the `hit` event and, for armed variants, the `socket_hand_R` empty.
- After any pipeline change: `npm run test:assets`.

## See also
[Clip spec options](../reference/clip-spec-options.md) · [Trace a source clip](../runbooks/add-an-attack-clip.md#1-trace-the-source)
