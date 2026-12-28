// Things to wear, on the hero or the ship (data). They change nothing but looks. render/WornView.js makes them, ui/Shop.js sells them.
// {id, name, about, on: 'hero' | 'ship', slot (one thing per slot), price (coins) or need {kind, n} (found, not bought), icon (a model of kit 'finds': its picture in the shop), look (WornView's shapes)}
export const COSMETICS = [
  { id: 'garland_marigold', icon: 'marigold', name: 'Marigold garland', about: 'Orange flowers, worn round the neck.', on: 'hero', slot: 'neck', price: 20, look: { shape: 'garland', names: ['marigold', 'marigold_y', 'marigold'] } },
  { id: 'garland_jasmine', icon: 'jasmine', name: 'Jasmine garland', about: 'White flowers with a little green, worn round the neck.', on: 'hero', slot: 'neck', price: 35, look: { shape: 'garland', names: ['jasmine'] } },
  { id: 'armlets_bronze', icon: 'armlet_bronze', name: 'Bronze armlets', about: 'A twisted snake on each upper arm, a head at both ends.', on: 'hero', slot: 'arms', price: 40, look: { shape: 'armlets', model: 'armlet_bronze' } },
  { id: 'armlets_gold', icon: 'armlet_gold', name: 'Gold armlets', about: 'Heavy gold with a tall crest and a ruby, one on each upper arm.', on: 'hero', slot: 'arms', price: 110, look: { shape: 'armlets', model: 'armlet_gold' } },
  { id: 'beads_red', icon: 'amulet', name: 'String of red beads', about: 'The beads you found, with a tiger claw in the middle. Needs 8 red beads.', on: 'hero', slot: 'chest', need: { kind: 'bead', n: 8 }, look: { shape: 'beads' } },
  { id: 'pennant_red', icon: 'streamer_red', name: 'Red streamers', about: 'Long red streamers with gold lotuses, from both ends of the yard.', on: 'ship', slot: 'yard', price: 30, look: { shape: 'pennant', model: 'streamer_red' } },
  { id: 'pennant_peacock', icon: 'streamer_peacock', name: 'Peacock streamers', about: 'Rows of peacock feathers in blue, green and gold, in Murugan\'s colours.', on: 'ship', slot: 'yard', price: 70, look: { shape: 'pennant', model: 'streamer_peacock' } },
  { id: 'lamps', icon: 'deck_lamp', name: 'Deck lamps', about: 'Four brass oil lamps along the rails, each with a goose on top.', on: 'ship', slot: 'rails', price: 60, look: { shape: 'lamps' } },
  { id: 'bow_garland', icon: 'mango_leaf', name: 'Garland for the bow', about: 'Marigolds and mango leaves hung over the bow, as at a festival.', on: 'ship', slot: 'bow', price: 45, look: { shape: 'bow', names: ['marigold', 'marigold_y', 'marigold'] } },
  { id: 'bells_mast', icon: 'mast_bells', name: 'Bells on the mast', about: 'Bronze bells that ring as the ship moves. Needs 4 temple bells.', on: 'ship', slot: 'bells', need: { kind: 'bell', n: 4 }, look: { shape: 'bells' } },
];
export const cosmetic = (id) => COSMETICS.find((c) => c.id === id) ?? null;
