---
title: Zombie clips
type: reference
summary: The shambling clip set: which source drives which cycle, what is mirrored, and licence status.
tags: [animation, licence]
code: [tools/blender/lib/anim/clips.py, tools/blender/lib/retarget.py, assets/anims/src]
related: [cannibal-islander.md]
status: current
confidence: verified
updated: 2026-12-21
---

Seven clips supplied by the user, registered as `ZOMBIE` in `clips.py`. A character opts in per cycle: `motion={'walk': {'cycle': 'zombie_walk'}}`.

| Cycle | Source in `assets/anims/src/` | Credit in file |
|---|---|---|
| `zombie_idle` | `Idle_-_zombie` | **none** |
| `zombie_walk` | `Walk_-_zombie_forwards_left` | CC0 |
| `zombie_walk_r`, `zombie_walk_l` (mirrored) | `Walk_-_zombie_sideways_right` | CC0 |
| `zombie_run` | `Run_-_zombie_forwards_right` | CC0 |
| `zombie_run_l`, `zombie_run_r` (mirrored) | `Run_-_zombie_sideways_left` | CC0 |
| `zombie_scratch` | `Strike_-_zombie_scratch` | **none** |
| `zombie_bite` | `Strike_-_zombie_bite` | CC0 |

CC0 means the file's metadata credits Universal Animation Library 2 by Quaternius. The idle and scratch files carry no credit, so confirm their licence before release.

## Facts

- `mirror=True` swaps left and right, so one sideways clip serves both directions (`retarget.mirror_pose`).
- `reach` names the striking bone: the right hand for the scratch, `Head` for the bite. Export places the bite's contact at the mouth, not the crown.
- The clips keep the hands open; a character holding something must close its fist (see `fist()` in the islander spec).
