---
title: Slingshot model
type: reference
summary: Forked-branch slingshot for the left hand; cords and pouch follow the drawing hand through three morph targets.
tags: [item, weapon, prop]
code: [assets/props/slingshot/spec.py, tools/charkit/props.py, src/render/props.js, public/models/props/slingshot.json]
tests: [tests/assets.mjs]
related: [../concepts/ranged-weapons.md, environment-models.md, art-direction.md, ../gotchas/socket-axis-blender-y-is-three-minus-z.md]
status: current
confidence: verified
updated: 2026-12-22
---

TL;DR: prop `slingshot`, grip class `slingshot`, socket `hand_L`. Set the morph influences `pouch_x`, `pouch_y`, `pouch_z` to the pouch's offset from rest, in metres of socket space.

## Design
Hardwood fork, hide-wrapped grip, brass butt cap, red binding, twisted sinew cords, hide pouch. No rubber: the setting is the early first millennium.

## Facts
| | |
|---|---|
| Socket space | grip at the origin, +Y up the fork, arms along ±Z; in `hand_L` the shot flies toward +X and the pouch is pulled toward -X |
| JSON | `pouch` (rest), `tips`, `max_draw` (m), `drives` (morph names) |
| three.js axes | JSON points are in Blender axes. In the prop's local space (x, y, z) becomes (x, z, -y). The influences stay in socket axes |

## How the moving parts work
- A `Piece` may have `drive` (points -> 0..1) and a `Prop` `drives` ({name: direction}). `stages/export.py:add_drives` turns them into morph targets. Cords weigh 0 at the fork and 1 at the pouch, so they stay straight for any pouch position.
- `cloneWithLook` in `src/render/props.js` shares each mesh's influences with its ink outline. Set them on the mesh only.

## In game (2026-12-22)
The warrior has the `hand_L` socket; the `slingshot` item, its clips, the closed left fist and the shot are in [ranged weapons](../concepts/ranged-weapons.md). The fist is posed at runtime from the aim clip (item `fingers`), not baked into a grip variant.
