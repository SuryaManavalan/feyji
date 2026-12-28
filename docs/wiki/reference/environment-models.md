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
| `cham` (second island) | tower_split (hollow, the shrine stands inside), tower, tower_lean, tower_stump, gate, plinth, stair, wall, wall_broken, rubble, chunk, altar, finial |
| `basalt` (night) | great_face, lamp_pillar, lamp_pillar_broken, lamp_columns, lamp_hand (each with a `wick` socket; bowl rim at 1.35 m = `POST.h`), shelf, steps, doorway, columns, columns_wall, columns_low, slab_eye, slab_spiral, block (loose), shards |
| `candi` (third) | terrace_low, terrace_high, stupa_great, stupa, stupa_pierced, stupa_broken, gate, stair, panel_ship, panel_dance, wall (breakable), guardian, post, rubble, coral_a, coral_b |
| `trees` | giant, fig, tree_a, tree_b, sapling, palm_tall, palm_lean, palm_young, fan_palm, banana, bamboo, log, stump |
| `plants` | fern, fern_big, nest_fern, taro, taro_giant, bush, bush_fine, fan_bush, heliconia, orchid, grass, reeds, creeper, litter, vines |
| `goals` | banner_pole, flag_race / _bells / _carry / _waves / _guard (cloth), drum_great, drum_small, bell, bell_frame, bell_cloth, hoop_a, hoop_b, hoop_cloth, lamp, hand_torch, brazier, beacon, lantern, edge_a, edge_b, edge_c, bird ([how they move](../concepts/cloth-and-flame.md)) |
| `flora_first` | rain_tree, tree_fern, screw_pine, torch_ginger, ferns |
| `flora_second` (gold grove) | flame_tree, flame_lean, white_tree, dead_giant, gold_bamboo, karst_fang, ochre_ledge, cliff_vines, dry_grass, plume_grass, gold_fern, agave, ember_bush, petals |
| `flora_night` (dead forest) | bone_tree, bone_fork, black_fig, thorn, columns, column_steps, glow_troop, glow_tower, glow_snag, ash_fern, ink_bush, ash_grass, bone_litter, glow_mat |
| `flora_third` (mangrove) | mangrove, mangrove_low, nipa, breathers, driftwood, tide_rock, tide_stack, lotus, lilies, sea_grass, silver_bush |
| `flora_king` (avenue, overgrown court) | cotton_giant, cotton_tree, frangipani, gold_tree, root_run, dusk_rock, ti_plant, croton, dusk_grass, red_lotus, gold_litter |
| `mushrooms` | red_cluster, parasol, funnels, blue_troop, giant, shelf_snag |
| `camp` | tent_ridge, tent_cone, lean_to, hide_rack, hide_pile, pallet, pallet_stack, platform, palisade, fence, pole, pole_stack, tripod, torch, totem, hearth, bench, jar, jars, basket, basket_lid, dugout |
| `cannibal_camp` | cook_pit, bone_chimes, watcher, face_frame, cage, smoke_rack, bone_heap, skull_stakes |
| `camp_second` (ochre people, huts on stilts) | hut_a, hut_b, walk, watch, skin_rack_a, skin_rack_b, screen_a, screen_b, standard_a, standard_b, post_a, post_b, cage, ochre_bench, hearth |
| `camp_night` (lightless, no fire; `skins_*` + `_cloth`) | pit_a, pit_b, nest_a, nest_b, skins_a, skins_a_cloth, skins_b, skins_b_cloth, chimes_a, chimes_b, guide_a, guide_b, lamp_heap, stone_a, stone_b, listener |
| `camp_third` (tide people) | rib_arch_a, rib_arch_b, whale_skull, drift_wall_a, drift_wall_b, deck, raft_hut_a, raft_hut_b, fish_trap_a, fish_trap_b, net_poles_a, net_poles_b, shell_heap_a, shell_heap_b, canoe_rack, fish_rack, pearl_table, post_a, post_b |
| `camp_king` (war camp; `banner_*` + `_cloth`, braziers with a `brazier` socket) | palisade_a, palisade_b, gate_post_a, gate_post_b, banner_a, banner_a_cloth, banner_b, banner_b_cloth, throne, rack_a, rack_b, trophy_a, trophy_b, brazier_a, brazier_b, war_tent, archer_stand, feast |
| `ship` | galley, gangplank (see [Chola galley](chola-galley.md)) |

To add one: [runbook](../runbooks/add-an-environment-model.md). Look rules: [art direction](art-direction.md).
