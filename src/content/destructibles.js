// How each environment model comes apart: the first rule whose pattern matches 'kit/model' wins.
//   mat:   materials.js
//   how:   'shatter' into its pieces (public/models/env/pieces.json) | 'fell' chopped through where it is hit, the rest
//          topples | 'clear' gone in a burst of bits (undergrowth) | 'fixed' never breaks
//   loose: not planted: it can be dragged (DragSystem), and a blow that doesn't break it can shove it
//   tough: hit point multiplier;  bedded: lies in the ground, so falling rubble doesn't break it
const RULES = [
  [/^rocks\/(cliff|karst)/, { mat: 'boulder', how: 'fixed' }],             // the island's own bones
  [/^rocks\/pebbles/, { mat: 'boulder', how: 'fixed' }],
  [/^rocks\//, { mat: 'boulder', how: 'shatter' }],
  [/^ruins\/block/, { mat: 'sandstone', how: 'shatter', loose: true }],
  [/^ruins\/yoni/, { mat: 'sandstone', how: 'fixed' }],                    // the shrine must stay possible to finish
  [/^ruins\/lingam/, { mat: 'sandstone', how: 'fixed', loose: true }],
  [/^sacred\/lingam_/, { mat: 'sandstone', how: 'fixed', loose: true }],
  [/^sacred\/crystal_seat|^finds\/hand_stone/, { mat: 'sandstone', how: 'fixed' }],
  [/^sacred\//, { mat: 'crystal', how: 'fixed', loose: true }],
  [/^ruins\/(paving|steps)/, { mat: 'sandstone', how: 'shatter', tough: 3, bedded: true }],
  [/^ruins\//, { mat: 'sandstone', how: 'shatter' }],
  // the temples of the second, night and third island (assets/environment/{cham,basalt,candi})
  [/^cham\/(tower|gate|plinth|stair)/, { mat: 'brick', how: 'fixed' }],
  [/^cham\/(altar|finial)/, { mat: 'sandstone', how: 'shatter' }],
  [/^cham\//, { mat: 'brick', how: 'shatter' }],
  [/^basalt\/block/, { mat: 'basalt', how: 'shatter', loose: true }],
  [/^basalt\/(slab|shards)/, { mat: 'basalt', how: 'shatter' }],
  [/^basalt\//, { mat: 'basalt', how: 'fixed' }],                          // living rock; the lamps are the story's
  [/^candi\/(terrace|stupa_great|gate|stair|coral)/, { mat: 'andesite', how: 'fixed' }],
  [/^candi\/wall/, { mat: 'andesite', how: 'clear' }],                                     // big pieces would bury the lingam's top piece behind it
  [/^candi\//, { mat: 'andesite', how: 'shatter' }],
  [/^angkor\/(gallery|naga|lion|dancer|court_pillar)/, { mat: 'sandstone', how: 'shatter', tough: 2 }],       // the great temple: its small parts break,
  [/^angkor\/(giant_stones|fallen)/, { mat: 'sandstone', how: 'shatter', tough: 3 }],
  [/^angkor\/strangler/, { mat: 'hardwood', how: 'fixed' }],
  [/^angkor(_high)?\//, { mat: 'sandstone', how: 'fixed' }],                                                  // terraces, stairs, gates and towers stay
  [/^trees\/fig/, { mat: 'hardwood', how: 'fixed' }],                      // held up by all its roots: a landmark
  [/^trees\/(giant|tree_)/, { mat: 'hardwood', how: 'fell' }],
  [/^trees\/bamboo/, { mat: 'bamboo', how: 'fell' }],
  [/^trees\/(log|stump)/, { mat: 'hardwood', how: 'shatter' }],
  [/^trees\//, { mat: 'softwood', how: 'fell' }],
  [/^plants\/(litter|creeper)/, { mat: 'plant', how: 'fixed' }],
  [/^plants\//, { mat: 'plant', how: 'clear' }],
  // the islands' own growth (assets/environment/flora_*)
  [/^flora_\w+\/(black_fig|cotton_giant|root_run|columns|karst_fang|tide_stack)/, { mat: 'hardwood', how: 'fixed' }],      // landmarks, like the figs and the karst
  [/^flora_\w+\/(\w*rock|\w*ledge|column_steps)/, { mat: 'boulder', how: 'shatter' }],
  [/^flora_\w+\/gold_bamboo/, { mat: 'bamboo', how: 'fell' }],
  [/^flora_\w+\/(rain_tree|flame_\w+|white_tree|dead_giant|bone_\w*(tree|fork)|mangrove\w*|cotton_tree|gold_tree)/, { mat: 'hardwood', how: 'fell' }],
  [/^flora_\w+\/(tree_fern|screw_pine|frangipani)/, { mat: 'softwood', how: 'fell' }],
  [/^flora_\w+\/(driftwood|glow_snag)/, { mat: 'hardwood', how: 'shatter' }],
  [/^flora_\w+\/glow_tower/, { mat: 'fungus', how: 'shatter' }],
  [/^flora_\w+\/glow_troop/, { mat: 'fungus', how: 'clear' }],
  [/^flora_\w+\/(petals|\w+_litter|glow_mat|cliff_vines|lilies|lotus|red_lotus|breathers)/, { mat: 'plant', how: 'fixed' }],
  [/^flora_/, { mat: 'plant', how: 'clear' }],
  [/^mushrooms\/shelf_snag/, { mat: 'hardwood', how: 'shatter' }],
  [/^mushrooms\/giant/, { mat: 'fungus', how: 'shatter' }],
  [/^mushrooms\//, { mat: 'fungus', how: 'clear' }],
  [/^camp\/jars?$/, { mat: 'clay', how: 'shatter', loose: true }],
  [/^camp\/basket/, { mat: 'wicker', how: 'shatter', loose: true }],
  [/^camp\/(tent|hide|lean_to)/, { mat: 'hide', how: 'shatter' }],
  [/^camp\/hearth/, { mat: 'boulder', how: 'fixed' }],
  [/^camp\/(pallet|bench)/, { mat: 'timber', how: 'shatter', loose: true }],
  [/^camp\//, { mat: 'timber', how: 'shatter' }],
  [/^ship\//, { mat: 'timber', how: 'fixed' }],                          // the way home
  [/^longboat\//, { mat: 'timber', how: 'fixed' }],
  // the tribes' camps (assets/environment/camp_{second,night,third,king})
  [/^camp_\w+\/\w+_cloth$/, { mat: 'hide', how: 'clear' }],                // banners, hung skins: with their poles (Scenery `hangs`)
  [/^camp_\w+\/(hearth|brazier_\w|throne|lamp_heap|whale_skull|stone_\w|gate_post_\w)/, { mat: 'boulder', how: 'fixed' }],      // the marks of a place
  [/^camp_king\/palisade/, { mat: 'timber', how: 'clear' }],                 // it shuts a narrow gate: its stakes would jam there, and that is the only way on
  [/^camp_second\/ochre_bench/, { mat: 'boulder', how: 'shatter' }],
  [/^camp_second\/screen/, { mat: 'wicker', how: 'shatter', tough: 2 }],
  [/^camp_second\/skin_rack/, { mat: 'hide', how: 'shatter' }],
  [/^camp_night\/(pit|nest)/, { mat: 'hide', how: 'shatter', tough: 2 }],
  [/^camp_night\/chimes/, { mat: 'bone', how: 'shatter' }],
  [/^camp_third\/(rib_arch|shell_heap)/, { mat: 'bone', how: 'shatter', tough: 2 }],
  [/^camp_third\/(fish_trap)/, { mat: 'wicker', how: 'shatter', loose: true }],
  [/^camp_king\/feast/, { mat: 'timber', how: 'shatter', loose: true }],
  [/^camp_(second|night|third|king)\//, { mat: 'timber', how: 'shatter' }],
  [/^cannibal_camp\/cook_pit/, { mat: 'boulder', how: 'fixed' }],
  [/^cannibal_camp\/(bone|skull)/, { mat: 'bone', how: 'shatter' }],
  [/^cannibal_camp\/face_frame/, { mat: 'hide', how: 'shatter' }],
  [/^cannibal_camp\//, { mat: 'timber', how: 'shatter' }],
];
const FIXED = { mat: 'sandstone', how: 'fixed' };

export const destructible = (id) => RULES.find(([re]) => re.test(id))?.[1] ?? FIXED;
