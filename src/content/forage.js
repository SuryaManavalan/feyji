// Foraging: what striking the ground with an item can turn up (ForageSystem). Per item id:
//   ammo     what it finds (equipment.ammo key)
//   chance   per strike that reaches the ground (0..1)
//   reach    how far above the ground the strike's tip may still be and count (m)
//   max      no more finds above this many carried
export const FORAGE = {
  spear: { ammo: 'pebble', chance: 0.2, reach: 0.3, max: 40 },
};
