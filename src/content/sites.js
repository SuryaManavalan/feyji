// Building sites: a base standing in the level and the pieces that have to be brought to it (gameplay/systems/BuildSystem.js).
//   base:  the placement ('kit/model') the site is built on; positions below are in its model space (metres)
//   title / done: what the prompts call it, and say when it is finished
//   slots: {name, accepts: 'kit/model', label, at: [x, y, z] where the piece's own origin ends up, yaw (deg),
//          reach: m (flat) between the slot and the piece's nearer end within which letting go sets it in}
// More pieces, or more sites, are more entries here.
export const SITES = {
  shrine: {
    base: 'ruins/yoni', title: 'the shrine', done: 'The shrine is complete',
    slots: [{ name: 'lingam', accepts: 'ruins/lingam', label: 'the lingam', at: [0, 0.44, 0], yaw: 0, reach: 2.4 }],
  },
};
