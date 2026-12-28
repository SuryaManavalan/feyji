// Building sites: a base standing in the level and the pieces that have to be brought to it (gameplay/systems/BuildSystem.js).
//   base:  the placement ('kit/model') the site is built on; positions below are in its model space (metres)
//   title / done: what the prompts call it, and say when it is finished
//   slots: {name, accepts: 'kit/model', label, at: [x, y, z] where the piece's own origin ends up, yaw (deg),
//          reach: m (flat) between the slot and the piece's nearer end within which letting go sets it in}
//          after: the name of the slot that has to be filled first (optional)
// A site opens only in a level that holds all its pieces, so several can share a base.
// More pieces, or more sites, are more entries here.
export const SITES = {
  shrine: {
    base: 'ruins/yoni', title: 'the shrine', done: 'The shrine is complete',
    slots: [{ name: 'lingam', accepts: 'ruins/lingam', label: 'the lingam', at: [0, 0.44, 0], yaw: 0, reach: 2.4 }],
  },
  // the great temple: the crystal's own seat (assets/environment/sacred/spec.py)
  crystal: {
    base: 'sacred/crystal_seat', title: 'the great shrine', done: 'The great shrine is complete',
    slots: [{ name: 'lingam', accepts: 'sacred/crystal_lingam', label: 'the crystal lingam', at: [0, 0.968, 0], yaw: 0, reach: 3.2 }],
  },
  // the third island: the lingam lies broken in three. `at` = 0.44 + the piece's FOOT (assets/environment/sacred/spec.py)
  broken: {
    base: 'ruins/yoni', title: 'the shrine', done: 'The shrine is complete',
    slots: [
      { name: 'base', accepts: 'sacred/lingam_base', label: 'the foot of the lingam', at: [0, 0.44, 0], yaw: 0, reach: 2.4 },
      { name: 'middle', accepts: 'sacred/lingam_middle', label: 'the middle of the lingam', at: [0, 0.7531, 0], yaw: 0, reach: 2.4, after: 'base' },
      { name: 'top', accepts: 'sacred/lingam_top', label: 'the top of the lingam', at: [0, 1.1101, 0], yaw: 0, reach: 2.4, after: 'middle' },
    ],
  },
};
