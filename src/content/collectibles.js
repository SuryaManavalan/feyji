// What can be picked up (data). gameplay/systems/PickupSystem.js runs it, render/PickupView.js shows it.
// KINDS   what a thing is: name; reach (m) within which it is taken; pull: m from which it comes to the player (coins); keep: once
//         found it stays found (P.purse.found); untilFed: back on every visit until Nambi has cooked it (P.fed), as the story forgets it was found; set: they count together, over all islands
// COLLECTIBLES  per island (hunt spec.id): {id (unique for ever: progress is saved under it), kind, at [x, z], y (m above the ground),
//         n (coins); food: name (as in "You found ..."), about, look (its shape in render/PickupView.js)}
// PAGES   what the pages say, in the order they were written. Plain words: docs/wiki/concepts/dialogue.md. All of it is (proposed).
import { at } from '../world/levels/axis.js';                           // [metres inland from the landing, metres to the right]

export const KINDS = {
  coin: { name: 'coin', reach: 0.9, pull: 3 },
  bead: { name: 'red bead', reach: 1.1, keep: true, set: true, about: 'A polished carnelian bead. Traders brought them to these islands before the cannibals came.' },
  bell: { name: 'temple bell', reach: 1.1, keep: true, set: true, about: 'A small bronze bell from the temple. It belongs in the shrine, so the crew will hang it there again.' },
  page: { name: 'page', reach: 1.1, keep: true, set: true, about: 'A page written by Captain Kadamban, who came to these islands fifty years ago.' },
  food: { name: 'food', reach: 1.1, untilFed: true },                                // one per island; Nambi cooks it (content/story)
};
// what grows or crawls where: spread into the island's `food` entry
export const FOOD = {
  pepper: { look: 'pepper', name: 'wild pepper', about: 'A vine with ripe peppercorns. Bring it to Nambi on the ship and he will cook with it.' },
  honey: { look: 'honey', name: 'wild honey', about: 'A comb full of honey, and the bees have left it. Bring it to Nambi on the ship.' },
  crab: { look: 'crab', name: 'a mud crab', about: 'It is big, and it is angry. Bring it to Nambi on the ship.' },
  jackfruit: { look: 'jackfruit', name: 'a ripe jackfruit', about: 'One fruit is enough for the whole crew. Bring it to Nambi on the ship.' },
};

// where coins come from besides the ground; finish: for setting the lingam
export const COINS = {
  dead: [2, 4], finish: 25, bell: 5,
  breaks: [[/^camp\/jars?$/, 0.6, [1, 3]], [/^camp\/basket/, 0.45, [1, 2]]],        // [model, chance, how many]
  spread: 0.9, ready: 0.45,                                                          // m they scatter; s before one can be taken
};

export const COLLECTIBLES = {
  island: [
    { id: 'island.page1', kind: 'page', at: [-17.5, -27.5], page: 0 },
    { id: 'island.page2', kind: 'page', at: [16.6, -2.2], page: 1 },
    { id: 'island.bell1', kind: 'bell', at: [5.2, 29.5] },
    { id: 'island.bead1', kind: 'bead', at: [31, -13] }, { id: 'island.bead2', kind: 'bead', at: [-27, 9] }, { id: 'island.bead3', kind: 'bead', at: [21, 21] },
    { id: 'island.food', kind: 'food', at: [-33, 1], ...FOOD.pepper },
    { id: 'island.coins1', kind: 'coin', at: [-30, -10], n: 6 }, { id: 'island.coins2', kind: 'coin', at: [12.4, 27], n: 6 },
    { id: 'island.coins3', kind: 'coin', at: [-10, 28], n: 6 }, { id: 'island.coins4', kind: 'coin', at: [28, 5], n: 6 },
  ],
  second: [
    { id: 'second.page1', kind: 'page', at: at(31, 18.5), page: 2 }, { id: 'second.page2', kind: 'page', at: at(97, 4), page: 3 },
    { id: 'second.bell1', kind: 'bell', at: at(83, -17) }, { id: 'second.food', kind: 'food', at: at(14, 24), ...FOOD.honey },
    { id: 'second.bead1', kind: 'bead', at: at(30, -22) }, { id: 'second.bead2', kind: 'bead', at: at(58, 30) }, { id: 'second.bead3', kind: 'bead', at: at(57, -34) },
    { id: 'second.coins1', kind: 'coin', at: at(24, 16.5), n: 6 }, { id: 'second.coins2', kind: 'coin', at: at(12, -16), n: 6 }, { id: 'second.coins3', kind: 'coin', at: at(77, 21), n: 8 }, { id: 'second.coins4', kind: 'coin', at: at(63, -28), n: 8 },
  ],
  night: [
    { id: 'night.bell1', kind: 'bell', at: at(92, -14) }, { id: 'night.food', kind: 'food', at: at(24, 24), ...FOOD.pepper },
    { id: 'night.bead1', kind: 'bead', at: at(28, -20) }, { id: 'night.bead2', kind: 'bead', at: at(52, 28) }, { id: 'night.bead3', kind: 'bead', at: at(80, 14) },
    { id: 'night.coins1', kind: 'coin', at: at(47, 23), n: 8 }, { id: 'night.coins2', kind: 'coin', at: at(33, -24), n: 7 }, { id: 'night.coins3', kind: 'coin', at: at(60, -22), n: 8 }, { id: 'night.coins4', kind: 'coin', at: at(72, 23), n: 8 },
  ],
  third: [
    { id: 'third.page1', kind: 'page', at: at(65.4, 4.6), page: 4 }, { id: 'third.page2', kind: 'page', at: at(12, 34), page: 5 },
    { id: 'third.bell1', kind: 'bell', at: at(66, -6) }, { id: 'third.food', kind: 'food', at: at(58, -21), ...FOOD.crab },
    { id: 'third.bead1', kind: 'bead', at: at(56, 40) }, { id: 'third.bead2', kind: 'bead', at: at(72, -32) }, { id: 'third.bead3', kind: 'bead', at: at(102, 9) },
    { id: 'third.coins1', kind: 'coin', at: at(39, 38), n: 8 }, { id: 'third.coins2', kind: 'coin', at: at(93, 11), n: 8 }, { id: 'third.coins3', kind: 'coin', at: at(38, -38), n: 8 }, { id: 'third.coins4', kind: 'coin', at: at(12, -20), n: 6 },
  ],
  king: [
    { id: 'king.page1', kind: 'page', at: at(31, 16), page: 6 }, { id: 'king.page2', kind: 'page', at: at(80, -13), page: 7 },
    { id: 'king.bell1', kind: 'bell', at: at(84, 13) }, { id: 'king.food', kind: 'food', at: at(11, 20), ...FOOD.jackfruit },
    { id: 'king.bead1', kind: 'bead', at: at(32, -20) }, { id: 'king.bead2', kind: 'bead', at: at(62, 24) },
    { id: 'king.coins1', kind: 'coin', at: at(28, 7), n: 8 }, { id: 'king.coins2', kind: 'coin', at: at(47, 8), n: 8 }, { id: 'king.coins3', kind: 'coin', at: at(56, -17), n: 10 },
  ],
};

export const PAGES = [
  { title: 'First page', text: 'We landed on the first island for water. The chart shows no village, but we found cooking pits with human bones in them. I have told the men to stay together. Kadamban, captain.' },
  { title: 'Second page', text: 'The temple here has lost its lingam. The stone is lying in the masons\' yard. I asked the men to help me carry it back. They want to leave, so we sail tomorrow.' },
  { title: 'Third page', text: 'Four men went to cut wood on the second island and did not come back. This morning one of them walked out of the forest. He did not know my name, and he tried to bite me.' },
  { title: 'Fourth page', text: 'The people here were not born like this. An old carving shows it: first they lost the lingam, then they began to eat each other. We should have put the first stone back.' },
  { title: 'Fifth page', text: 'We found the rule carved in the drowned temple. Whoever kills the last cannibal becomes one, unless the lingam is standing again soon after. I have shown it to every man aboard.' },
  { title: 'Sixth page', text: 'There is a boy in my crew. I put him in the small boat with all our water and told him to row to the trade route. Somebody has to live and tell the others.' },
  { title: 'Seventh page', text: 'My men were dying and there was one cannibal left. I killed it, because nobody else would. I am hungry all the time now, and food does not help.' },
  { title: 'Last page', text: 'I still remember my name today. If you meet me and I do not, kill me. Then put the crystal lingam back in its place. I tried, but I cannot move it alone.' },
];
