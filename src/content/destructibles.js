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
  [/^ruins\/(paving|steps)/, { mat: 'sandstone', how: 'shatter', tough: 3, bedded: true }],
  [/^ruins\//, { mat: 'sandstone', how: 'shatter' }],
  [/^trees\/fig/, { mat: 'hardwood', how: 'fixed' }],                      // held up by all its roots: a landmark
  [/^trees\/(giant|tree_)/, { mat: 'hardwood', how: 'fell' }],
  [/^trees\/bamboo/, { mat: 'bamboo', how: 'fell' }],
  [/^trees\/(log|stump)/, { mat: 'hardwood', how: 'shatter' }],
  [/^trees\//, { mat: 'softwood', how: 'fell' }],
  [/^plants\/(litter|creeper)/, { mat: 'plant', how: 'fixed' }],
  [/^plants\//, { mat: 'plant', how: 'clear' }],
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
  [/^cannibal_camp\/cook_pit/, { mat: 'boulder', how: 'fixed' }],
  [/^cannibal_camp\/(bone|skull)/, { mat: 'bone', how: 'shatter' }],
  [/^cannibal_camp\/face_frame/, { mat: 'hide', how: 'shatter' }],
  [/^cannibal_camp\//, { mat: 'timber', how: 'shatter' }],
];
const FIXED = { mat: 'sandstone', how: 'fixed' };

export const destructible = (id) => RULES.find(([re]) => re.test(id))?.[1] ?? FIXED;
