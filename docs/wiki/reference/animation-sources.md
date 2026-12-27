---
title: Animation sources
type: reference
summary: Mocap is the animation base (free KinemIQ clips, Mixamo for acting); procedural only as tweaks on top.
tags: [animation, sources]
code: [tools/kinemiq/kinemiq.mjs, tools/blender/lib/retarget.py, assets/anims/src]
related: [../runbooks/intake-kinemiq-clip.md]
status: current
confidence: observed
updated: 2026-12-27
---

- User decision (2026-12-21): use pre-made mocap "as much as possible"; procedural keyframes looked clunky.
- Source: KinemIQ library (kinemiq.app/animations; embedded in its studio). **Free items only** — premium cards are marked ✦; free exports say "This export is free.".
- Rig: UE mannequin bone names → `retarget.MAPS['ue_mannequin']`.
- Known gaps (2026-12-21): every spear/stab clip is premium (the spear thrust is the cross-punch clip with the spear levelled); no clean standalone sword backhand (we use the rising cut inside `Sword - slash combo`).
- **Mixamo** (2026-12-27, the user's go-ahead) for acting: KinemIQ has few free gestures. The user downloads (Adobe login): FBX Binary, **With Skin**, 30 fps. Without a body the file has no neutral pose and the retarget is far off; `retarget.Source` refuses it.
- Mixamo files go in `assets/anims/private/` (git-ignored: the repo is public and the raw files may not be passed on). A clip definition names the file without folder or extension (`source_file`); a cycle whose file isn't on this machine can't be baked.
- Another skeleton family = one table in `retarget.ALIASES`.
- Downloaded sources live in `assets/anims/src/` (raw layer: never edited).
