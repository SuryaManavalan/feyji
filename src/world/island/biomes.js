// What each island is made of, as data: its ground (ground.js) and what grows where (jungle.js). An island names its biome in its land
// ({biome: 'second'}, world/levels). Models: 'plants/fern', or '~flame_tree' for one of the island's own kit (assets/environment/flora_*).
//   kits: what it loads besides the common ones;  trample: how far from a path trees keep, m
//   stands: planted in this order, each claiming its ground: {zone, ids: ['a', ['b', 3] (three times as likely)], n: how many (for an island of 40 m shore; scaled with its size),
//     room: its radius, scale: [a, b], grove: [size (m), cover 0..1] only inside patches of noise, y, lean: grows toward the sea, float: on the water,
//     ring: [[ids, n, r0, r1], ..] undergrowth round it, group: [n, r0, r1]: more of the same, smaller, close by; pad: metres kept from sites;  row: {step, off}: in pairs along the paths instead}
//   zones: forest (inland), path (beside the ways), open (near ways and clearings), temple (round the temple), shore, beach, shallows (wading depth, lagoons and moats too),
//     water (up to 1.2 m deep), rim (the edge of a drop, facing out)
const HILL = { base: '#7d7062' };

export const BIOMES = {
  // the green island: young, wet, alive
  island: {
    kits: ['flora_first'],
    ground: { grass: { base: '#66803a', dark: '#46602c', lit: '#93a84c' }, path: { base: '#96694a', dark: '#6b4530', stone: '#a08a6c' }, litter: { base: '#6b5a35', dark: '#4a3f26', cols: ['#7a5f35', '#8d6a38', '#5c6a30', '#6d4a2c'] },
      sand: { base: '#d2b384', dark: '#b08e62' }, rock: HILL, bed: { base: '#5d6a55', dark: '#46574c' } },
    floor: [['plants/fern', 2], 'plants/fern_big', 'plants/taro', 'plants/bush', 'plants/bush_fine', 'plants/nest_fern', 'plants/creeper', 'plants/grass', '~ferns'],
    fungi: ['mushrooms/red_cluster', 'mushrooms/parasol', 'mushrooms/funnels', 'mushrooms/blue_troop'],
    stands: [
      { zone: 'forest', ids: ['trees/giant'], n: 4, room: 1.9, pad: 1.5, scale: [0.85, 1.12], ring: [['floor', 11, 1.9, 4.2], ['fungi', 2, 1.6, 2.6]] },
      { zone: 'forest', ids: ['~rain_tree'], n: 4, room: 1.6, pad: 1.8, scale: [0.85, 1.1], ring: [['floor', 8, 1.6, 4.4]] },
      { zone: 'forest', ids: [['trees/tree_a', 2], 'trees/tree_b'], n: 34, room: 0.95, pad: 0.6, scale: [0.8, 1.35], grove: [8, 0.62], ring: [['floor', 5, 0.7, 2.4], ['fungi', 0.3, 0.45, 0.8]] },
      { zone: 'forest', ids: ['~tree_fern'], n: 11, room: 0.6, pad: 0.4, scale: [0.75, 1.25], group: [2, 1.3, 2.6], ring: [[['~ferns', 'plants/nest_fern'], 2, 0.7, 1.6]] },
      { zone: 'forest', ids: ['trees/bamboo'], n: 6, room: 1.0, pad: 0.8, scale: [0.85, 1.15], group: [1, 1.5, 2.0] },
      { zone: 'forest', ids: ['trees/banana'], n: 10, room: 0.7, pad: 0.3, scale: [0.85, 1.2], ring: [[['plants/taro', '~torch_ginger', 'plants/taro_giant'], 3, 0.8, 1.8]] },
      { zone: 'forest', ids: ['trees/fan_palm'], n: 9, room: 0.6, scale: [0.8, 1.2] },
      { zone: 'forest', ids: ['trees/sapling'], n: 12, room: 0.4, scale: [0.7, 1.3] },
      { zone: 'forest', ids: ['trees/log'], n: 4, room: 1.5, pad: 0.5, scale: [0.85, 1.15], ring: [[['plants/fern', 'mushrooms/red_cluster', 'mushrooms/funnels'], 4, 0.9, 1.9]] },
      { zone: 'forest', ids: ['trees/stump', 'mushrooms/shelf_snag'], n: 4, room: 0.5 },
      { zone: 'forest', ids: ['rocks/boulder_big', 'rocks/boulder_a', 'rocks/boulder_b', 'rocks/slab'], n: 9, room: 1.4, pad: 0.3, y: -0.12, scale: [0.75, 1.1], ring: [[['rocks/boulder_c', 'rocks/pebbles'], 3, 1.5, 2.3], [['plants/fern', 'plants/grass', 'plants/orchid'], 3, 1.3, 2.4]] },
      { zone: 'forest', ids: ['floor', 'plants/fan_bush', 'plants/litter', 'plants/taro_giant', '~torch_ginger'], n: 105, pad: -0.3, scale: [0.75, 1.25] },
      { zone: 'path', ids: ['plants/orchid', 'plants/heliconia', '~torch_ginger', 'plants/grass', 'plants/fern', 'rocks/pebbles'], n: 26, scale: [0.7, 1.05] },
      { zone: 'open', ids: ['plants/grass'], n: 150, scale: [0.7, 1.4] },
      { zone: 'shore', ids: ['trees/palm_tall', ['trees/palm_lean', 2], 'trees/palm_young'], n: 26, room: 0.7, lean: true, scale: [0.85, 1.2], ring: [[['plants/reeds', 'plants/grass', 'plants/fan_bush'], 0.6, 0.4, 1.2]] },
      { zone: 'shore', ids: ['~screw_pine'], n: 8, room: 0.9, scale: [0.8, 1.2] },
      { zone: 'beach', ids: ['rocks/boulder_a', 'rocks/boulder_c', 'rocks/slab', 'rocks/boulder_b', 'rocks/pebbles'], n: 13, room: 0.9, y: -0.12, scale: [0.6, 1.1] },
    ],
  },

  // the burning gorge: open gold grass under wide flame trees, thickets of golden bamboo, pale trunks far apart
  second: {
    kits: ['flora_second'], trample: 1.5,
    ground: { grass: { base: '#c49e4c', dark: '#9a7438', lit: '#e6c56c', n: 1150, long: 9 }, path: { base: '#b9744a', dark: '#8c5032', stone: '#c89a68', cracks: 14 }, litter: { base: '#a5683a', dark: '#84502c', cols: ['#c2482a', '#d0682f', '#b98a48', '#9c3c22', '#d8ac54'], n: 150, size: [3, 6], slim: 0.6 },
      sand: { base: '#d9a968', dark: '#b27c44', shell: '#f3dcae' }, rock: { base: '#b07c48', dark: '#74452a', lit: '#dba96c' }, bed: { base: '#6a8478', dark: '#4a6a66' } },
    floor: [['~dry_grass', 5], '~plume_grass', '~gold_fern', '~ember_bush'],
    stands: [
      { zone: 'forest', ids: ['~flame_tree'], n: 13, room: 1.4, pad: 1.5, scale: [0.9, 1.3], ring: [[['~petals'], 2, 0.3, 2.0], [['~dry_grass', '~gold_fern'], 4, 1.2, 3.6]] },
      { zone: 'temple', ids: ['~flame_tree', '~flame_lean'], n: 3, room: 1.4, pad: 1.0, scale: [0.95, 1.2], ring: [[['~petals'], 2, 0.3, 2.0]] },
      { zone: 'forest', ids: ['~flame_lean'], n: 11, room: 1.0, pad: 1.0, scale: [0.8, 1.2], ring: [[['~petals'], 1, 0.8, 1.6], [['~dry_grass', '~ember_bush'], 3, 1.0, 2.6]] },
      { zone: 'forest', ids: ['~white_tree'], n: 13, room: 1.1, pad: 0.8, scale: [0.8, 1.25], group: [1, 2.2, 3.5], ring: [[['~plume_grass', ['~dry_grass', 3]], 4, 0.6, 2.2]] },
      { zone: 'forest', ids: ['~gold_bamboo'], n: 9, room: 1.2, pad: 0.8, scale: [0.8, 1.15], grove: [14, 0.42], group: [2, 1.9, 2.8] },
      { zone: 'forest', ids: ['~karst_fang'], n: 5, room: 1.7, pad: 0.6, y: -0.2, scale: [0.8, 1.3], ring: [[['~agave', '~ochre_ledge', '~dry_grass'], 4, 1.8, 3.0]] },
      { zone: 'forest', ids: ['~ochre_ledge'], n: 6, room: 1.4, pad: 0.3, y: -0.08, scale: [0.7, 1.2], ring: [[['~agave', 'rocks/pebbles', '~dry_grass'], 4, 1.4, 2.4]] },
      { zone: 'rim', ids: ['~cliff_vines'], n: 24, room: 1.0, scale: [0.8, 1.15] },
      { zone: 'forest', ids: ['~plume_grass', ['~dry_grass', 3]], n: 130, pad: -0.3, grove: [9, 0.5], scale: [0.8, 1.35] },
      { zone: 'forest', ids: ['~ember_bush', '~gold_fern', '~agave', '~petals'], n: 34, pad: -0.3, scale: [0.75, 1.25] },
      { zone: 'path', ids: ['~agave', '~dry_grass', '~gold_fern', 'rocks/pebbles', '~petals'], n: 26, scale: [0.7, 1.05] },
      { zone: 'open', ids: ['~dry_grass'], n: 105, scale: [0.7, 1.4] },
      { zone: 'shore', ids: ['trees/palm_lean', 'trees/palm_tall'], n: 11, room: 0.7, lean: true, scale: [0.9, 1.25], ring: [[['~dry_grass', '~agave'], 1, 0.4, 1.4]] },
      { zone: 'beach', ids: ['~ochre_ledge', '~karst_fang', 'rocks/pebbles'], n: 9, room: 1.4, y: -0.15, scale: [0.55, 1.0] },
    ],
  },

  // the dark island: a dead forest one can see through; what glows shows where things are
  night: {
    kits: ['flora_night'],
    ground: { grass: { base: '#61616b', dark: '#3e3e49', lit: '#8a8a8c', n: 700, long: 5 }, path: { base: '#77706f', dark: '#4c474c', lit: '#77716e', stone: '#a8a39a', stones: 34 }, litter: { base: '#524d57', dark: '#35323c', cols: ['#55525c', '#3a3644', '#8c877e', '#2c2a34'], slim: 0.26, n: 150 },
      sand: { base: '#5d5a60', dark: '#3c3a43', lit: '#76747a', shell: '#d8d4c8' }, rock: { base: '#44454e', dark: '#26272e', lit: '#6c6e78' }, bed: { base: '#33434a', dark: '#222f38' } },
    floor: [['~ash_fern', 3], ['~ash_grass', 3], '~ink_bush', '~thorn', '~bone_litter'],
    stands: [
      { zone: 'forest', ids: ['~black_fig'], n: 8, room: 1.8, pad: 2.0, scale: [0.9, 1.35], ring: [[['~ash_fern', '~ink_bush', '~glow_mat'], 6, 1.6, 3.6], [['~glow_troop'], 2, 1.0, 2.0]] },
      { zone: 'forest', ids: ['~bone_tree'], n: 24, room: 1.3, pad: 0.8, scale: [0.85, 1.5], ring: [[['~bone_litter', '~ash_grass'], 3, 0.6, 2.4]] },
      { zone: 'forest', ids: ['~bone_fork'], n: 18, room: 1.0, pad: 0.6, scale: [0.8, 1.5], ring: [[['~ash_grass', '~ash_fern'], 2, 0.6, 2.0]] },
      { zone: 'forest', ids: ['~columns'], n: 9, room: 1.8, pad: 0.8, y: -0.15, scale: [0.8, 1.5], ring: [[['~column_steps'], 2, 2.0, 2.8], [['~glow_troop', '~ash_grass'], 2, 1.8, 2.8]] },
      { zone: 'forest', ids: ['~glow_tower'], n: 9, room: 0.9, pad: 0.4, scale: [0.7, 1.35], ring: [[['~glow_troop'], 3, 0.7, 2.0], [['~glow_mat'], 1, 0.2, 0.8]] },
      { zone: 'forest', ids: ['~glow_snag'], n: 7, room: 0.6, pad: 0.4, scale: [0.85, 1.3], ring: [[['~glow_mat', '~ash_fern'], 2, 0.5, 1.4]] },
      { zone: 'forest', ids: ['~thorn'], n: 22, room: 0.9, pad: 0.5, scale: [0.8, 1.4], grove: [10, 0.45], group: [1, 1.2, 2.0] },
      { zone: 'forest', ids: ['floor'], n: 90, pad: -0.3, grove: [9, 0.6], scale: [0.75, 1.3] },
      { zone: 'path', ids: ['~glow_troop', '~ash_grass', '~glow_mat', '~ash_grass', '~ash_fern'], n: 26, scale: [0.6, 1.0] },
      { zone: 'open', ids: ['~ash_grass', '~ash_grass', '~bone_litter'], n: 90, scale: [0.7, 1.3] },
      { zone: 'shore', ids: ['~bone_fork', '~bone_tree', '~column_steps'], n: 14, room: 1.2, lean: true, scale: [0.7, 1.2] },
      { zone: 'beach', ids: ['~columns', '~column_steps', '~column_steps'], n: 14, room: 1.5, y: -0.3, scale: [0.6, 1.2] },
    ],
  },

  // the drowned island: mangrove in the shallows all round, lotus in the lagoon, nipa where the ground is low
  third: {
    kits: ['flora_third'],
    ground: { grass: { base: '#66806a', dark: '#40584a', lit: '#a3b796' }, path: { base: '#8a8274', dark: '#5f5a50', stone: '#c9c4b4', stones: 60 }, litter: { base: '#57584a', dark: '#3b4138', cols: ['#7c8a6c', '#59664f', '#a39b84', '#6f5f50'], slim: 0.34, n: 160 },
      sand: { base: '#c9c0ac', dark: '#9d9a8c', lit: '#eae4d4', shells: 44, shell: '#f3b7ac' }, rock: { base: '#73807c', dark: '#4a5856', lit: '#a7b2aa' }, bed: { base: '#5c7a70', dark: '#41605c', lit: '#86a698' } },
    floor: [['~silver_bush', 2], ['~sea_grass', 3], '~nipa'],
    stands: [
      { zone: 'shallows', ids: ['~mangrove', '~mangrove_low'], n: 26, room: 1.7, scale: [0.85, 1.3], ring: [[['~breathers'], 2, 1.2, 2.8]] },
      { zone: 'forest', ids: ['~mangrove', '~mangrove', '~mangrove_low'], n: 26, room: 1.5, pad: 1.2, scale: [0.9, 1.55], grove: [11, 0.62], ring: [[['~breathers', '~sea_grass', '~silver_bush'], 4, 1.2, 3.0]] },
      { zone: 'forest', ids: ['~nipa'], n: 14, room: 1.0, pad: 0.9, scale: [0.75, 1.15], group: [1, 1.8, 2.8], ring: [[['~sea_grass'], 2, 0.8, 1.8]] },
      { zone: 'shallows', ids: ['~nipa'], n: 10, room: 1.2, scale: [0.8, 1.2] },
      { zone: 'water', ids: [['~lotus', 2], '~lilies'], n: 26, room: 1.3, float: true, grove: [12, 0.55], scale: [0.8, 1.35] },
      { zone: 'forest', ids: ['~tide_stack', '~tide_rock'], n: 8, room: 1.3, pad: 0.4, y: -0.1, scale: [0.7, 1.2], ring: [[['~sea_grass', '~silver_bush'], 3, 1.2, 2.2]] },
      { zone: 'forest', ids: ['~driftwood'], n: 4, room: 1.6, pad: 0.5, scale: [0.8, 1.2] },
      { zone: 'forest', ids: ['~silver_bush', '~sea_grass', '~sea_grass'], n: 80, pad: -0.3, scale: [0.75, 1.3] },
      { zone: 'path', ids: ['~sea_grass', '~breathers', 'rocks/pebbles'], n: 22, scale: [0.6, 1.0] },
      { zone: 'open', ids: ['~sea_grass'], n: 90, scale: [0.5, 1.0] },
      { zone: 'beach', ids: ['~driftwood', '~tide_rock', '~tide_rock', '~tide_stack'], n: 16, room: 1.3, y: -0.1, scale: [0.6, 1.15] },
      { zone: 'shore', ids: ['~nipa', 'trees/palm_lean'], n: 9, room: 1.0, lean: true, scale: [0.7, 1.1] },
    ],
  },

  // the king's island: planted once, an avenue of frangipani and gold; then left alone, silk-cotton trees standing over everything
  king: {
    kits: ['flora_king'],
    ground: { grass: { base: '#75633c', dark: '#4a3a34', lit: '#b38f4c', n: 1100 }, path: { base: '#94695a', dark: '#664441', stone: '#b59a86', stones: 60 }, litter: { base: '#8a5a2c', dark: '#4e3330', cols: ['#d9a53a', '#c07a28', '#e6c565', '#8f2430', '#b8862e'], size: [3, 5], slim: 0.55, n: 230 },
      sand: { base: '#b98f7a', dark: '#8a6262', lit: '#dcb594', shell: '#f1d9b0' }, rock: { base: '#6a5560', dark: '#433441', lit: '#957a80' }, bed: { base: '#5a5262', dark: '#3d3a4c' } },
    litter: 0.3,
    floor: [['~dusk_grass', 3], ['~croton', 1], '~ti_plant', '~gold_litter'],
    stands: [
      { zone: 'path', ids: ['~frangipani', '~frangipani', '~gold_tree'], row: { step: 6.5, off: 4.0 }, room: 0.9, pad: 0.2, scale: [0.9, 1.25], ring: [[['~gold_litter', '~ti_plant'], 2, 0.5, 1.6]] },
      { zone: 'temple', ids: ['~cotton_giant'], n: 3, room: 3.2, pad: 2.2, scale: [0.95, 1.15], ring: [[['~root_run', '~gold_litter', '~croton'], 6, 3.0, 5.5]] },
      { zone: 'forest', ids: ['~cotton_giant'], n: 4, room: 3.2, pad: 2.2, scale: [0.85, 1.1], ring: [[['~root_run', '~gold_litter', '~ti_plant'], 6, 3.0, 5.5]] },
      { zone: 'forest', ids: ['~cotton_tree'], n: 24, room: 1.3, pad: 1.0, scale: [0.8, 1.3], ring: [[['~gold_litter', '~dusk_grass', '~croton'], 4, 1.0, 2.8]] },
      { zone: 'forest', ids: ['~gold_tree'], n: 13, room: 1.2, pad: 1.0, scale: [0.85, 1.3], ring: [[['~gold_litter'], 2, 0.4, 2.0], [['~ti_plant', '~dusk_grass'], 2, 1.0, 2.4]] },
      { zone: 'forest', ids: ['~frangipani'], n: 9, room: 0.9, pad: 0.6, scale: [0.85, 1.3] },
      { zone: 'water', ids: ['~red_lotus'], n: 30, room: 1.3, float: true, scale: [0.8, 1.3] },
      { zone: 'forest', ids: ['~dusk_rock'], n: 8, room: 1.4, pad: 0.4, y: -0.1, scale: [0.75, 1.4], ring: [[['~ti_plant', '~dusk_grass'], 3, 1.4, 2.4]] },
      { zone: 'forest', ids: ['floor', '~croton', '~root_run'], n: 105, pad: -0.3, scale: [0.75, 1.3] },
      { zone: 'path', ids: ['~ti_plant', '~croton', '~dusk_grass', '~gold_litter'], n: 34, scale: [0.7, 1.05] },
      { zone: 'open', ids: ['~dusk_grass', '~dusk_grass', '~gold_litter'], n: 130, scale: [0.7, 1.35] },
      { zone: 'shore', ids: ['trees/palm_tall', 'trees/palm_lean', '~frangipani'], n: 15, room: 0.8, lean: true, scale: [0.9, 1.25] },
      { zone: 'beach', ids: ['~dusk_rock', 'rocks/pebbles'], n: 11, room: 1.4, y: -0.15, scale: [0.6, 1.1] },
    ],
  },
};
export const biomeKits = (id) => BIOMES[id ?? 'island']?.kits ?? [];
