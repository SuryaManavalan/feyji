// Hunts: the first game loop. Arrive on the beach, find and kill every islander (gameplay/modes/hunt.js).
// Positions are level coordinates [x, z] (metres); facing in radians (0 = +Z). Content: tune here, no code.
//   start     where the player arrives and respawns
//   player    health, regen {delay s, rate hp/s}
//   quarry    who is hunted: default archetype and health; corpse = s a body lies before it goes; spots =
//             [x, z, facing, archetype?]. An archetype that isn't registered falls back to the default.
//   people    who is there to talk to (content/crew.js: the ship's crew)
//   respawn   s after the player dies before it's back at the start
//   build     then a site to finish (content/sites.js, BuildSystem): {site, objective (HUD text), locked (shown
//             at the site while islanders live)}; the hunt is won when it's complete
//   end       the end screen: title, text
//   build     site (content/sites.js), objective, locked: why it takes nothing yet; hold: n: only the last n pieces have to wait for the last kill
//   intro / outro  scenes (content/cutscenes.js) on arriving, and in the evening once the spirit is bound
//   story     goal (the island's big one, a small line on the screen), steps (what to do now: a plain order, verb, thing, where; they are done in this order) and what happens on the way (gameplay/systems/QuestSystem.js); quarry.waves: more of the hunted, called in by it
import { crew } from './crew.js';
import { at, toward } from '../world/levels/axis.js';

// a spot by [metres inland, metres to the right], looking at another such place
const spot = (a, b, [c, d], kind) => { const p = at(a, b); return [...p, toward(p, at(c, d)), kind]; };
const near = (a, b, r) => [...at(a, b), r];

const NIGHT_LAMPS = ['Follow the path and light the first lamp (E)', 'Light the lamp on the left of the path (E)', 'Light the lamp in the dead village (E)', 'Light the lamp up on the hill (E)', 'Light the lamp in front of the temple (E)'];

export const HUNTS = {
  island: {
    id: 'island', outro: 'evening1',
    title: 'Hunt the islanders',
    intro: 'arrival',                          // the scene it opens with (content/cutscenes.js)
    // the beach where the path from the masonry yard (the temple builders' supplies) comes down to the sea
    // just off the ship's plank (world/island/landing.js), its bow in view
    start: { at: [26, -24], facing: -0.2 },
    player: { health: 100, regen: { delay: 6, rate: 6 } },
    quarry: {
      archetype: 'cannibal_islander', health: 60, corpse: 30,
      spots: [
        [17, -13, 2.4],                          // by the yard, the first one you meet
        [-11, -8, 0.8, 'cannibal_smiler'],       // the camp
        [-17, -13, 1.6],
        [-12, -15, 0.2, 'cannibal_borrowed'],
        [-4, 21, 3.0],                           // the temple
        [5, 26, 3.6, 'cannibal_smiler'],
        [8, 12, 1.0],                            // the jungle between
        [-10, 6, 2.0, 'cannibal_borrowed'],
      ],
    },
    people: crew(),
    respawn: 4,
    build: {
      site: 'shrine',
      objective: 'Drag the lingam from the stone yard to the temple',
      locked: 'The cannibals are still alive. Kill them all first.',
    },
    story: {
      goal: 'Free the island from the spirit',
      steps: [
        { id: 'hunt', text: 'Kill the cannibals who live on this island', done: { left: [null, 0] }, go: { kill: true }, lost: 60 },
        { id: 'stone', text: 'Go to the stone yard near the beach and take hold of the lingam', bring: 'Drag the lingam to the temple and let go at the shrine', done: { phase: 'won' }, go: { piece: 'lingam' } },
      ],
    },
    end: { title: 'The spirit is trapped', text: 'All the cannibals are dead. The shrine is rebuilt, and it holds the spirit under the lingam.' },
  },
  // The second island (world/levels/second.js): they fight back; the gorge; Maran in the cage. Story: docs/wiki/concepts/campaign.md
  second: {
    id: 'second', title: 'Find Maran', intro: 'second_arrival', outro: 'evening2',
    start: { at: [26, -24], facing: -0.2 },
    player: { health: 100, regen: { delay: 6, rate: 6 } },
    quarry: {
      archetype: 'cannibal_islander', health: 60, corpse: 30,
      spots: [
        spot(22, 9, [8, 0], 'cannibal_smiler'),                                       // the first one doesn't run
        spot(28, 14, [18, 1], 'cannibal_swarmer'), spot(24.5, 11.5, [18, 1], 'cannibal_swarmer'), spot(30, 13, [18, 1], 'cannibal_swarmer'),   // the hollow
        spot(53, 0, [40, -1], 'cannibal_brute'),                                      // across the tree
        spot(70, 18, [58, 0], 'cannibal_swarmer'), spot(75, 20, [58, 0], 'cannibal_swarmer'), spot(77, 26, [66, 8], 'cannibal_borrowed'), spot(70, 22, [66, 8], 'cannibal_brute'),   // the camp
        spot(66, -21, [64, -9], 'cannibal_islander'), spot(82, -4, [74, -10], 'cannibal_smiler'),
      ],
      waves: { late: [spot(60, 14, [66, -8], 'cannibal_swarmer'), spot(58, 12, [66, -8], 'cannibal_swarmer'), spot(62, 16, [66, -8], 'cannibal_brute')] },
    },
    people: crew(undefined, ['oarsman'], 'second').concat([{ who: 'oarsman', tree: 'second.oarsman', position: [at(80, 27)[0], 3.3, at(80, 27)[1]], facing: 1.2 }]),
    respawn: 4,
    build: { site: 'shrine', objective: 'Drag the lingam from the stone yard to the temple. Maran helps you pull', needs: { flag: 'side.second.guard', text: 'Light a fire at the flag first, so that the ship knows you are alive' }, locked: 'The cannibals are still alive. Kill them all first.' },
    story: {
      goal: 'Find Maran and rebuild the shrine',
      captive: { who: 'oarsman', free: 'freed' },
      steps: [
        { id: 'track', text: 'Follow the path inland to the gorge and look for Maran', done: { any: [{ near: near(38, -1, 8) }, { flag: 'bridge' }] }, at: at(38, -1), way: true },
        { id: 'cross', text: 'Cut down the leaning tree with the axe (6) to cross the gorge', done: { flag: 'bridge' }, at: at(40.4, -1.2), go: { level: 'bridge' }, hint: 'Cut the tree down with the axe (6)' },
        { id: 'find', text: 'Walk over the fallen tree and look for Maran in the camp', done: { any: [{ near: near(78, 26, 9) }, { flag: 'freed' }] }, at: at(78, 26), way: true },
        { id: 'free', text: 'Break the cage in the camp and free Maran', done: { flag: 'freed' }, at: at(80, 27), go: { level: 'cage' }, hint: 'Hit the cage to break it' },
        { id: 'light', text: 'Light a fire at the flag (E), so that the ship sees you', during: 'Stay by the fire and keep the cannibals away', back: 'Go back to the fire!', done: { flag: 'side.second.guard' }, at: at(61, 5), go: { side: 'side.second.guard' } },
        { id: 'kill', text: 'Kill the rest of the cannibals', done: { left: [null, 0] }, go: { kill: true } },
        { id: 'stone', text: 'Go to the stone yard and take hold of the lingam', bring: 'Drag the lingam to the temple and let go at the shrine', done: { phase: 'won' }, go: { piece: 'lingam' } },
      ],
      beats: [
        { when: { near: near(24, 6, 9) }, do: { note: ['These ones fight back', 'Hold F to raise your shield. Raise it just as he strikes and you throw him off'] } },
        { when: { near: near(38, -1, 9), not: 'bridge' }, do: { note: ['The gorge', 'The far side is too steep to climb, and there is no way round. The dead tree is long enough to reach across. If you fall in, there is a slope up on this side, left and right.'] } },
        { when: { flag: 'bridge', near: near(69, 13, 9) }, do: { say: { who: 'oarsman', text: 'Anna! Over here! I am in the cage!' } } },
        { when: { flag: 'freed' }, after: 0.6, do: { say: { who: 'oarsman', text: 'You came! I thought they would eat me tonight.' }, follow: 'oarsman' } },
        { when: { flag: 'freed' }, after: 5, do: { say: { who: 'oarsman', text: 'I am staying with you. I can pull, and I can shout when I see one.' } } },
        { when: { flag: 'freed' }, after: 9, do: { wave: 'late', note: ['They heard the cage break', 'More cannibals are coming'] } },
      ],
    },
    end: { title: 'Maran is safe', text: 'All the cannibals on this island are dead, and the shrine holds the spirit. Maran is back with the crew.' },
  },
  // The night island (world/levels/night.js): a flame that burns down, five lamps, people who live in the dark, one who puts the lamps out; then the sun
  night: {
    id: 'night', title: 'The five lamps', intro: 'night_arrival', outro: 'evening_night',
    start: { at: [26, -24], facing: -0.2 },
    player: { health: 100, regen: { delay: 6, rate: 6 } },
    fires: { torch: 48, light: 4.6, lamp: 7.5, dazzle: 4.5, bearer: 'ship_cook', again: 25, beaten: 12 },
    quarry: {
      archetype: 'cannibal_islander', health: 60, corpse: 30,
      spots: [
        spot(24, 8, [14, 0], 'cannibal_shade'), spot(25, -5, [14, 0], 'cannibal_shade'),                                                                     // the first lamp
        spot(38, -23, [30, -10], 'cannibal_shade'), spot(42, -14, [30, -10], 'cannibal_shade'), spot(33, -23, [30, -10], 'cannibal_shade'),                  // the second
        spot(48, 19, [40, 2], 'cannibal_shade'), spot(40, 21, [40, 2], 'cannibal_shade'), spot(50, 12, [40, 2], 'cannibal_shade'), spot(45, 24, [40, 2], 'cannibal_smiler'),      // the village
        spot(70, 24, [58, 20], 'cannibal_shade'), spot(63, 25, [58, 20], 'cannibal_shade'), spot(71, 15, [58, 20], 'cannibal_brute'),                        // the fourth
        spot(78, 2, [72, 8], 'cannibal_shade'), spot(77, -11, [72, 8], 'cannibal_shade'),                                                                    // before the temple
      ],
      waves: {
        at2: [spot(28, -20, [36, -17], 'cannibal_shade'), spot(44, -20, [36, -17], 'cannibal_shade'), spot(38, -8, [36, -17], 'cannibal_shade')],
        at3: [spot(36, 18, [44, 15], 'cannibal_shade'), spot(52, 22, [44, 15], 'cannibal_shade'), spot(43, 5, [44, 15], 'cannibal_shade'), spot(52, 10, [44, 15], 'cannibal_swarmer')],
        at4: [spot(60, 12, [66, 19], 'cannibal_shade'), spot(74, 14, [66, 19], 'cannibal_shade'), spot(58, 23, [66, 19], 'cannibal_brute')],
        snuffer: [spot(80, -4, [72, 0], 'cannibal_snuffer'), spot(78, 6, [72, 0], 'cannibal_shade'), spot(76, -12, [72, 0], 'cannibal_shade')],
      },
    },
    people: crew(undefined, ['oarsman', 'ship_cook'], 'night').concat([{ who: 'ship_cook', tree: 'night.cook', position: [at(8, 2.6)[0], 1.2, at(8, 2.6)[1]], facing: 0.4 }, { who: 'oarsman', tree: 'night.oarsman', position: [at(6, 1.5)[0], 1.2, at(6, 1.5)[1]], facing: 0.4 }]),
    respawn: 4,
    build: { site: 'shrine', objective: 'Drag the lingam from the stone yard to the temple. Maran and Nambi help you pull', needs: { flag: 'dawn', text: 'Light all five lamps first. Nobody finds the way in the dark' }, locked: 'The cannibals are still alive. Kill them all first.' },
    story: {
      goal: 'Bring back the sun and rebuild the shrine',
      // in whatever order they are lit: the words and the place are those of the next dark one
      steps: [
        ...[1, 2, 3, 4, 5].map((n) => ({ id: `lamp${n}`, text: 'Light the next lamp (E)', lamps: NIGHT_LAMPS, done: { flag: `lamps_${n}` }, go: { lamp: true } })),
        { id: 'snuffer', text: 'Kill the one who puts the lamps out', done: { flag: 'snuffer_dead' }, go: { kill: 'cannibal_snuffer' }, lost: 20 },
        { id: 'again', text: 'Light the lamps that he put out (E)', done: { flag: 'dawn' }, go: { lamp: true }, lost: 25 },
        { id: 'kill', text: 'It is day. Kill the rest of the cannibals', done: { left: [null, 0] }, go: { kill: true } },
        { id: 'stone', text: 'Go to the stone yard and take hold of the lingam', bring: 'Drag the lingam to the temple and let go at the shrine', done: { phase: 'won' }, go: { piece: 'lingam' } },
      ],
      beats: [
        { when: {}, do: { follow: ['oarsman', 'ship_cook'] } },
        { when: {}, after: 2, do: { note: ['Your flame burns down', 'Any fire lights it again. When it is low, stand next to Nambi: he carries embers'] } },
        { when: { near: near(16, 2, 6) }, do: { say: { who: 'oarsman', text: 'Eyes, anna! They will not come near the fire!' }, note: ['The people of the dark', 'In the dark your blows hardly hurt them. Run at them with your flame and they are blinded: then strike'] } },
        { when: { flag: 'lamps_1' }, after: 1, do: { say: { who: 'ship_cook', text: 'It burns! Look at that! Now the next one.' } } },
        { when: { flag: 'lamps_2' }, after: 0.5, do: { wave: 'at2', note: ['They want the light gone', 'Stay by the lamp: they are blind near it. A blow from them beats your flame down'] } },
        { when: { flag: 'lamps_3' }, after: 0.5, do: { wave: 'at3' } }, { when: { flag: 'lamps_4' }, after: 0.5, do: { wave: 'at4' } },
        { when: { flag: 'lamps_2' }, after: 14, do: { say: { who: 'ship_cook', text: 'I kept the harbour lamp at home, thambi. Every night, for nine years.' } } },
        { when: { flag: 'lamps_2' }, after: 20, do: { say: { who: 'oarsman', text: 'Why did you stop, anna?' } } },
        { when: { flag: 'lamps_3' }, after: 16, do: { say: { who: 'ship_cook', text: 'One night I fell asleep and the lamp went out. A ferry hit the rocks. My wife was on it.' } } },
        { when: { flag: 'lamps_3' }, after: 26, do: { say: { who: 'oarsman', text: 'I did not know that, anna. I am sorry.' } } },
        { when: { flag: 'lamps_4' }, after: 16, do: { say: { who: 'ship_cook', text: 'Since then I cannot sit in the dark. So I cook. A kitchen always has a fire.' } } },
        { when: { flag: 'lamps_5' }, after: 2.5, do: { wave: 'snuffer', flag: 'snuffer', note: ['The one who puts out the lamps', 'He goes from lamp to lamp. Hit him hard while he is busy with one'] } },
        { when: { flag: 'snuffer' }, after: 4, do: { say: { who: 'ship_cook', text: 'No! Not the lamps! Stop him!' } } },
        { when: { flag: 'snuffer_dead', lit: [5, null] }, do: { flag: 'dawn', note: ['The sun is coming up', 'All five lamps are burning. By day these people are afraid of you'] } },
        { when: { flag: 'snuffer_dead', lit: [null, 4] }, do: { note: ['He is dead', 'Light the lamps that he put out'] } },
        { when: { flag: 'dawn' }, after: 9, do: { scene: 'night_dawn' } },
        { when: { flag: 'dawn' }, after: 12, do: { say: { who: 'ship_cook', text: 'Morning. I stayed awake the whole night, thambi. I stayed awake.' } } },
      ],
    },
    end: { title: 'The sun is up', text: 'All five lamps burn, and the shrine holds the spirit. Nambi says they can be seen from far out at sea.' },
  },
  // The third with a broken lingam, the fourth on the way (world/levels/third.js): three camps, a piece of the lingam in each; shields, darts, a room to break open; the last one is Ilango's brother
  third: {
    id: 'third', title: 'Three pieces', intro: 'third_arrival', outro: 'evening3',
    start: { at: [26, -24], facing: -0.2 },
    player: { health: 100, regen: { delay: 6, rate: 6 } },
    quarry: {
      archetype: 'cannibal_islander', health: 60, corpse: 30,
      spots: [
        spot(23, 5, [10, 0], 'cannibal_smiler'), spot(26, -10, [16, 0], 'cannibal_swarmer'),
        spot(33, 31, [28, 20], 'cannibal_shield'), spot(38, 33, [30, 22], 'cannibal_shield'), spot(37, 38, [33, 28], 'cannibal_smiler'), spot(33, 38, [33, 28], 'cannibal_swarmer'),       // behind the wood
        spot(96, 3, [84, 0], 'cannibal_darter'), spot(98, 11, [88, 14], 'cannibal_darter'), spot(90, 14, [82, 20], 'cannibal_darter'), spot(92, 6, [84, 14], 'cannibal_shield'), spot(95, 10, [86, 14], 'cannibal_brute'),   // on the platforms
        spot(40, -33, [32, -20], 'cannibal_brute'), spot(41, -38, [34, -24], 'cannibal_shield'), spot(48, -32, [40, -26], 'cannibal_swarmer'), spot(50, -36, [42, -28], 'cannibal_swarmer'),        // the stone houses
      ],
      waves: { brother: [spot(31, 2, [58, 0], 'cannibal_borrowed')] },
    },
    people: crew(undefined, ['oarsman'], 'third').concat([{ who: 'oarsman', tree: 'third.oarsman', position: [27.6, 1.2, -25.6], facing: -0.4 }]),
    respawn: 4,
    build: { site: 'broken', hold: 1, needs: { flag: 'side.third.guard', text: 'Guard Maran at the flag near the beach while he prays for the dead sailors' }, objective: 'Bring the last piece from the stone houses (left) to the temple', locked: 'The last piece goes in when all the cannibals are dead.' },
    story: {
      goal: 'Bring the three pieces of the lingam to the temple',
      steps: [
        { id: 'first', text: 'Take the foot of the lingam from the walled camp (right)', bring: 'Drag the foot of the lingam to the temple in the water', done: { pieces: [1, null] }, go: { piece: 'base' } },
        { id: 'second', text: 'Take the middle piece from the platforms behind the temple', bring: 'Drag the middle piece to the temple in the water', done: { pieces: [2, null] }, go: { piece: 'middle' } },
        { id: 'prayer', text: 'Go to the flag near the beach and let Maran pray there (E)', during: 'Keep the cannibals away from Maran until he has prayed', back: 'Go back to Maran!', done: { flag: 'side.third.guard' }, at: at(20, 12), go: { side: 'side.third.guard' } },
        { id: 'kill', text: 'Kill the rest of the cannibals', done: { left: [null, 0] }, go: { kill: true } },
        { id: 'stone', text: 'Break into the stone houses (left) with the maul (7): the last piece', bring: 'Drag the last piece to the temple in the water', done: { phase: 'won' }, go: { piece: 'top' } },
      ],
      beats: [
        { when: {}, do: { follow: 'oarsman' } },
        { when: { near: near(30, 22, 7) }, do: { say: { who: 'oarsman', text: 'Shields, anna. Break them, or get behind them.' }, note: ['Shields', 'The axe and the maul break a shield. The club knocks it aside. A parry works too'] } },
        { when: { near: near(84, 18, 8) }, do: { say: { who: 'oarsman', text: 'Darts! They are up on the platforms!' } } },
        { when: { near: near(42, -32, 5) }, do: { say: { who: 'oarsman', text: 'One piece is inside these walls. Use the maul.' } } },
        { when: { left: [null, 1] }, after: 2, do: { wave: 'brother', flag: 'brother_seen', note: ['One more', 'He is standing at the edge of the water. He wears a silver bracelet'] } },
        { when: { flag: 'brother_seen' }, after: 1.5, do: { say: { who: 'cannibal_borrowed', text: 'Pull, brother, pull, the sea is dark and wide.' } } },
        { when: { flag: 'brother_seen' }, after: 7, do: { say: { who: 'oarsman', text: 'That is Sattan\'s song. And Ilango has the same bracelet. Anna, that is his brother.' } } },
        { when: { left: [null, 0] }, after: 2, do: { say: { who: 'oarsman', text: 'We have to tell Ilango. The stone first. Quickly.' } } },
      ],
    },
    end: { title: 'The third shrine holds', text: 'The broken lingam stands again. Only the island of the cannibal king is left.' },
  },
  // The king (world/levels/king.js): two gates to break, his court, and the crystal lingam with the whole crew on it
  king: {
    id: 'king', title: 'The cannibal king', intro: 'king_arrival', outro: 'evening4',
    start: { at: [26, -24], facing: -0.2 },
    player: { health: 100, regen: { delay: 6, rate: 6 } },
    quarry: {
      archetype: 'cannibal_islander', health: 60, corpse: 30,
      spots: [
        spot(26, 3, [12, 0], 'cannibal_shield'), spot(26, -3, [12, 0], 'cannibal_shield'), spot(31, 5, [20, 0], 'cannibal_swarmer'), spot(32, -1, [20, 0], 'cannibal_swarmer'), spot(30, -5, [20, 0], 'cannibal_swarmer'),   // between the gates
        spot(45, 5, [36, 0], 'cannibal_darter'), spot(45, -13, [36, -6], 'cannibal_darter'), spot(46, -4, [36, -4], 'cannibal_brute'), spot(48, 1, [38, -2], 'cannibal_brute'), spot(47, -8, [38, -4], 'cannibal_shield'),     // behind the second
      ],
      waves: { king: [spot(76, 0, [60, 0], 'cannibal_king')], pack: [spot(70, 14, [62, 0], 'cannibal_swarmer'), spot(70, -14, [62, 0], 'cannibal_swarmer'), spot(80, 10, [62, 0], 'cannibal_swarmer')] },
    },
    people: crew(undefined, [], 'king'),
    respawn: 4,
    build: { site: 'crystal', objective: 'Drag the crystal lingam to the great temple. The crew helps you', locked: 'The king is still alive.' },
    story: {
      goal: 'Kill the king and bring the crystal lingam to the temple',
      steps: [
        { id: 'gate1', text: 'Break the first gate with the maul (7) and go through', done: { any: [{ near: near(28, 1, 5.5) }, { near: near(45, -3, 6) }] }, at: at(22, 0), ring: 2.7, hint: 'Break the gate with the maul (7)' },
        { id: 'gate2', text: 'Break the second gate with the maul (7) and go through', done: { near: near(62, 0, 18) }, at: at(40, -4), ring: 2.7, hint: 'Break the gate with the maul (7)' },
        { id: 'guards', text: 'Kill the guards on the way to the court', done: { any: [{ here: [null, 0] }, { flag: 'king' }] }, go: { kill: true } },
        { id: 'court', text: 'Go up to the court and beat the king\'s drum (E)', during: 'Kill the guards that the drum calls', done: { flag: 'king' }, at: at(56, -10), go: { side: 'side.king.waves' } },
        { id: 'king', text: 'Kill the cannibal king', done: { flag: 'king_dead' }, go: { kill: 'cannibal_king' } },
        { id: 'pack', text: 'Kill the last of his people', done: { left: [null, 0] }, go: { kill: true } },
        { id: 'stone', text: 'Take hold of the crystal lingam at the edge of the court', bring: 'Drag the crystal lingam into the great temple', done: { phase: 'won' }, go: { piece: 'lingam' } },
      ],
      beats: [
        { when: { flag: 'side.king.waves', left: [null, 4] }, do: { wave: 'king', flag: 'king' } },
        { when: { flag: 'king' }, after: 0.8, do: { scene: 'king_meets' } },
        { when: { any: [{ flag: 'cannibal_king_2' }, { flag: 'king_dead' }] }, do: { wave: 'pack', note: ['He calls the last of his people', 'The sword and the axe hit several at once'] } },
        { when: { flag: 'cannibal_king_3' }, do: { note: ['He throws himself at you', 'Get out of his way, and strike when he has swung'] } },
        { when: { left: [null, 0] }, after: 3, do: { follow: ['oarsman', 'ship_master', 'helmsman', 'ship_cook'], note: ['The king is dead', 'The spirit is in you now. The crew is coming up from the beach'] } },
        { when: { left: [null, 0] }, after: 7, do: { say: { who: 'oarsman', text: 'We are here, anna! Where is the crystal?' } } },
        { when: { left: [null, 0] }, after: 12, do: { say: { who: 'helmsman', text: 'At the edge of the court. Everybody take hold!' } } },
        { when: { left: [null, 0] }, after: 24, do: { say: { who: 'helmsman', text: 'Pull, brother, pull, the sea is dark and wide!' } } },
        { when: { left: [null, 0] }, after: 31, do: { say: { who: 'oarsman', text: 'Pull, brother, pull, there are others at your side!' } } },
        { when: { left: [null, 0] }, after: 46, do: { say: { who: 'ship_cook', text: 'Pull, brother, pull, the rice is hot and white!' } } },
        { when: { left: [null, 0] }, after: 53, do: { say: { who: 'ship_master', text: 'Pull, brother, pull, we all go home tonight!' } } },
      ],
    },
    end: { title: 'The spirit is gone', text: 'The king is dead, and the crystal lingam stands in the great temple. Nobody on these islands will turn into a cannibal again.' },
  },
};
