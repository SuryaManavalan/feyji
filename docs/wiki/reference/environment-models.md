---
title: Environment models
type: reference
summary: The setting and period rules, and every model in the environment kits.
tags: [world, art]
code: [assets/environment, public/models/env]
related: [chola-galley.md, ../pipelines/environment-kits.md, ../concepts/island-level.md]
status: current
confidence: verified
updated: 2026-12-26
---

Setting (user, 2026-12-21): a Southeast Asian jungle island, early first millennium CE.

Two peoples (user, 2026-12-22): an older, more advanced civilization built the temple (`ruins`). It is the kingdom's own ancestors (user, 2026-12-27; [lore](../../lore/peoples/temple-builders.md)). The cannibal islanders did not; they are far more primitive (`cannibal_camp`, see [islander gear](cannibal-gear.md)).

## Period rules
| do | don't |
|---|---|
| dry-laid laterite and sandstone, corbelled openings | true arches with keystones, mortar |
| lashed poles, split planks, pegs | nails, sawn boards, metal fittings |
| animal-hide tents, thatch, baskets, earthenware | canvas, glass, barrels |

## Models
Use as `<kit>/<model>` in `Scenery.place`. Sizes, tris and colliders are in `public/models/env/<kit>.json`.

| kit | models |
|---|---|
| `rocks` | boulder_a, boulder_b, boulder_c, boulder_big, slab, stack, pebbles, cliff, karst |
| `ruins` | block, block_long, block_cube, block_broken, frieze, rubble, cairn, wall, wall_window, wall_broken, wall_low, arch, arch_broken, steps, paving, pillar, pillar_broken, pillar_fallen, pillar_fig, yoni (shrine base), lingam, stele |
| `trees` | giant, fig, tree_a, tree_b, sapling, palm_tall, palm_lean, palm_young, fan_palm, banana, bamboo, log, stump |
| `plants` | fern, fern_big, nest_fern, taro, taro_giant, bush, bush_fine, fan_bush, heliconia, orchid, grass, reeds, creeper, litter, vines |
| `mushrooms` | red_cluster, parasol, funnels, blue_troop, giant, shelf_snag |
| `camp` | tent_ridge, tent_cone, lean_to, hide_rack, hide_pile, pallet, pallet_stack, platform, palisade, fence, pole, pole_stack, tripod, torch, totem, hearth, bench, jar, jars, basket, basket_lid, dugout |
| `cannibal_camp` | cook_pit, bone_chimes, watcher, face_frame, cage, smoke_rack, bone_heap, skull_stakes |
| `ship` | galley, gangplank (see [Chola galley](chola-galley.md)) |

To add one: [runbook](../runbooks/add-an-environment-model.md). Look rules: [art direction](art-direction.md).
