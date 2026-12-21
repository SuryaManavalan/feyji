---
title: Animation sources
type: reference
summary: Mocap clips from the free KinemIQ library are the animation base; procedural only as tweaks on top.
tags: [animation, sources]
code: [tools/kinemiq/kinemiq.mjs, tools/blender/lib/retarget.py, assets/anims/src]
related: [../runbooks/intake-kinemiq-clip.md]
status: current
confidence: observed
updated: 2026-12-21
---

- User decision (2026-12-21): use pre-made mocap "as much as possible"; procedural keyframes looked clunky.
- Source: KinemIQ library (kinemiq.app/animations; embedded in its studio). **Free items only** — premium cards are marked ✦; free exports say "This export is free.".
- Rig: UE mannequin bone names → `retarget.MAPS['ue_mannequin']`.
- Known gaps (2026-12-21): every spear/stab clip is premium (the spear thrust is the cross-punch clip with the spear levelled); no clean standalone sword backhand (we use the rising cut inside `Sword - slash combo`).
- Downloaded sources live in `assets/anims/src/` (raw layer: never edited).
