// The story's scenes (data for content/cutscenes.js): who says what aboard ship when an island is reached and in the evening after it, and the
// meeting with the king. Mostly talk, so a shot is built from who speaks: line(who, text, {shot, clip, look, after}).
// THE SONG runs through all five islands. Kadamban made it for the boys on his ship who were afraid at night; Sattan taught it to Ponnan, and Ponnan sang it
// all day. Ilango cannot bear to hear it (1), says why (2), it is how his brother is known (4), the king has forgotten the end of it (5):
//   Pull, brother, pull, the sea is dark and wide. / Pull, brother, pull, there are others at your side.
//   Pull, brother, pull, the rice is hot and white. / Pull, brother, pull, we all go home tonight.
// Words: plain and outright (docs/wiki/concepts/dialogue.md). All of it is (proposed): docs/wiki/concepts/campaign.md.

// everyone round the mast: at [x to the bow, z to starboard], look: degrees from the bow toward starboard (each looks into the circle)
const CIRCLE = {
  player: { at: [4.1, 0.15], look: 180, pitch: 22 }, ship_master: { at: [1.35, 1.0], look: 10 }, oarsman: { at: [3.2, -1.35], look: 75 },
  ship_cook: { at: [3.0, 1.45], look: -70 }, helmsman: { at: [1.5, -0.9], look: 20 },
};
const place = (...who) => who.map((w) => ({ who: w, deck: 'main', ...CIRCLE[w] }));
const EYES = { ship_cook: 1.4, helmsman: 1.42, ship_master: 1.56, oarsman: 1.66, player: 1.6, cannibal_king: 1.8 }, BACK = { cannibal_king: 1.5 };       // eye height (m); how much farther off the camera stays
const SECONDS = { helmsman: 0.078, ship_cook: 0.070, oarsman: 0.062, ship_master: 0.069, player: 0.063, cannibal_king: 0.079 };       // a letter
export const seconds = (who, text) => 0.8 + text.length * SECONDS[who];

// [ahead, up, to their right] of the camera; what it looks at; fov
const SHOTS = {
  right: (h) => [[1.75, h - 0.03, 0.75], [0, h - 0.1, 0], 30], left: (h) => [[1.75, h - 0.03, -0.75], [0, h - 0.1, 0], 30],
  close: (h) => [[1.35, h, 0.3], [0, h - 0.03, 0], 27], low: (h) => [[2.3, h - 0.6, 0.6], [0, h - 0.2, 0], 34],
};
// the hero's idle is a low fighting stance: seen from below it
const HERO = { right: [[1.9, 1.02, 0.7], [0, 1.3, 0], 31], left: [[1.9, 1.02, -0.7], [0, 1.3, 0], 31], close: [[1.5, 1.08, 0.35], [0, 1.34, 0], 29], low: [[2.3, 0.9, 0.6], [0, 1.2, 0], 34] };
function line(who, text, { shot = 'right', clip, look, hands = true, after = 0.7 } = {}) {
  const [at, to, fov] = who === 'player' ? HERO[shot] : SHOTS[shot](EYES[who]).map((v, i) => (i === 0 ? [v[0] * (BACK[who] ?? 1), v[1], v[2] * (BACK[who] ?? 1)] : v)), dur = 0.3 + seconds(who, text) + after, cues = [{ t: 0.3, say: { who, text, hands: hands && !clip } }];
  if (clip) cues.unshift({ t: 0, act: { who, clip, legs: 1 } });
  if (look != null) cues.unshift({ t: 0, face: { who, look } });
  return { dur, from: { at: { who, off: at }, look: { who, off: to }, fov }, to: { at: { who, off: [at[0] * 0.9, at[1], at[2] * 0.92] }, look: { who, off: to }, fov }, cues };
}
const wide = (dur, cues = []) => ({ dur, ease: 'smooth', from: { at: { ship: [10.5, 4.6, 5.2] }, look: { ship: [2.4, 2.7, 0] }, fov: 34 }, to: { at: { ship: [9.4, 4.3, 5.6] }, look: { ship: [2.4, 2.7, 0] }, fov: 34 }, cues });
const beach = (dur, cues = []) => ({ dur, ease: 'smooth', from: { at: { ship: [-29, 2.0, -14] }, look: { ship: [3, 4.5, 0] }, fov: 34 }, to: { at: { ship: [-21, 3.2, -12] }, look: { ship: [6, 4.2, 0] }, fov: 34 }, cues });
// little lights on the water round the ship (render/StoryView.js puts them there while a shot says `lights`)
const lights = (dur, cues = []) => ({ dur, lights: true, from: { at: { ship: [10.5, 2.2, -10.5] }, look: { ship: [-1, 1.0, -3.0] }, fov: 44 }, to: { at: { ship: [11.5, 3.6, -11.5] }, look: { ship: [-1, 0.8, -4.0] }, fov: 44 }, cues });
// the stone face of the dark island: where to stand and look comes from its level ('level' service: face {at, look})
const face = (dur, cues = []) => ({ dur, ease: 'smooth', gold: true, from: { at: { mark: 'face', off: 1.25 }, look: { mark: 'face' }, fov: 44 }, to: { at: { mark: 'face', off: 1 }, look: { mark: 'face' }, fov: 38 }, cues });
const over = (who, text, shot = wide) => shot(0.6 + seconds(who, text) + 0.6, [{ t: 0.6, say: { who, text } }]);

const ALL = ['ship_master', 'ship_cook', 'oarsman', 'helmsman'], BUT_MARAN = ALL.filter((w) => w !== 'oarsman');

export const STORY_SCENES = {
  // the evening after the first island
  evening1: {
    title: 'That evening, on the ship', cast: ALL, place: place('player', ...ALL), blend: 1.2,
    shots: [
      over('ship_cook', 'Listen! Frogs. This morning there were none. Sit down and eat!'),
      line('ship_master', 'One island is safe. The chart shows four more. We sail at dawn.', { shot: 'left' }),
      line('oarsman', 'Let me go ashore next time. I am tired of guarding a boat.', { shot: 'right' }),
      line('ship_master', 'No. You are nineteen, and you have never fought anyone. You stay on the ship.', { shot: 'close', hands: false }),
      line('helmsman', 'You did well with the stone. Where does a soldier learn to move a lingam?', { shot: 'right' }),
      line('player', 'My father was a mason. We built temples. I carried stones before I carried a sword.', { shot: 'left' }),
      line('helmsman', 'My rowers had a song for that. Pull, brother, pull, the sea is dark and wide.', { shot: 'right', hands: false, after: 0.5 }),
      line('oarsman', 'Pull, brother, pull, there are others at your side!', { shot: 'right', after: 0.4 }),
      line('ship_master', 'Stop. Not that song. Please.', { shot: 'close', hands: false, after: 1.6 }),
      wide(1.0),
    ],
  },
  // the second island: he is gone
  second_arrival: {
    cast: BUT_MARAN, blend: 1.4,
    shots: [
      over('ship_cook', 'Maran? Food! Maran! Where is that boy?', beach),
      line('ship_master', 'His spear is gone, and there are footprints on the beach. He went ashore alone in the night.', { shot: 'left' }),
      line('helmsman', 'He wanted to show us that he can fight. We should have listened to him.', { shot: 'right', clip: 'look_nervous' }),
      line('ship_master', 'Find him first. Then kill the cannibals and rebuild the shrine, the same as before.', { shot: 'close', look: 0, clip: 'point_forward' }),
      line('ship_master', 'Be careful. The cannibals here do not run away. They attack.', { shot: 'close', hands: false }),
    ],
  },
  evening2: {
    title: 'That evening, on the ship', cast: ALL, place: place('player', ...ALL), blend: 1.2,
    shots: [
      over('ship_cook', 'He is alive! Eat, Maran. Eat double. Eat my share!'),
      line('player', 'Your hand is red, thambi. Is that blood?', { shot: 'right', hands: false }),
      line('oarsman', 'It is paint. There is a stone next to the cage. Everybody they locked up put a hand on it.', { shot: 'close', hands: false }),
      line('oarsman', 'There are twenty-two hands. Mine is the only one of somebody who is still alive.', { shot: 'close', hands: false, after: 1.4 }),
      line('ship_master', 'The cannibals took my younger brother Ponnan last year. I was afraid I had lost you too.', { shot: 'close', hands: false, after: 1 }),
      line('ship_master', 'That rowing song was his. He sang it all day, and he sang it badly.', { shot: 'left', hands: false, after: 1.1 }),
      line('player', 'He pulled the lingam with me the whole way. I want him with me on the next island.', { shot: 'left' }),
      line('ship_master', 'Then he goes with you, and he does what you say.', { shot: 'left', hands: false }),
      wide(1.6),
    ],
  },
  night_arrival: {
    cast: ALL, place: place('helmsman', 'ship_cook'), blend: 1.4,
    shots: [
      over('ship_master', 'The sun should be up by now. It does not rise here any more.', beach),
      line('helmsman', 'There are five old lamps on this island. When they burned, the night ended. Somebody has put them out.', { shot: 'left' }),
      line('ship_master', 'Take a flame and light all five. Then kill the cannibals and rebuild the shrine.', { shot: 'close', look: 0, clip: 'point_forward' }),
      line('ship_cook', 'I am going with him. A flame burns down. I will carry embers in my pot.', { shot: 'right', hands: false }),
      line('oarsman', 'You, anna? You are afraid of the dark!', { shot: 'right' }),
      line('ship_cook', 'Yes. That is why I know how to look after a fire.', { shot: 'close', hands: false, after: 1 }),
    ],
  },
  // the lamps burn, and the sun comes up on the great stone face
  night_dawn: {
    cast: ['ship_cook', 'oarsman'], dark: false, blend: 1.6,
    shots: [
      face(6.2, [{ t: 0.4, say: { who: 'oarsman', text: 'Look at the big face! The sun is shining right into it!' } }]),
      line('ship_cook', 'They built it to look east. It has waited for this morning longer than I have been alive.', { shot: 'right', hands: false, after: 0.6 }),
      line('oarsman', 'Anna. The people of the dark have stopped. They are looking at the sun too.', { shot: 'left', hands: false, after: 0.8 }),
    ],
  },
  evening_night: {
    title: 'That evening, on the ship', cast: ALL, place: place('player', ...ALL), blend: 1.2,
    shots: [
      over('ship_master', 'Look back. You can still see all five lamps, and the stone face behind them.'),
      line('ship_cook', 'I kept the harbour lamp at home. One night I slept, and it went out. A ferry hit the rocks, and my wife was on it.', { shot: 'close', hands: false, after: 1.4 }),
      line('ship_master', 'Nambi. You have cooked for me for six years. You never said a word.', { shot: 'left', hands: false }),
      line('ship_cook', 'I made jokes. That is how I do not say things.', { shot: 'right', hands: false, after: 1 }),
      line('player', 'I left my father\'s yard after a quarrel. I have not spoken to him for five years. I do not talk about that either.', { shot: 'right', hands: false, after: 1.1 }),
      line('helmsman', 'There are things I have not told you. Not tonight. But soon.', { shot: 'close', hands: false, after: 1 }),
      line('oarsman', 'Tonight I will watch the lamp, Nambi anna. You can sleep.', { shot: 'right', after: 1 }),
      wide(3),
    ],
  },
  third_arrival: {
    cast: ALL, place: place('helmsman'), blend: 1.4,
    shots: [
      over('helmsman', 'The sea has covered half of this island. The temple stands in the water now.', beach),
      line('ship_master', 'The lingam here is broken into three pieces. Three camps have one piece each. Bring all three to the temple.', { shot: 'left' }),
      line('helmsman', 'It will still work. Set the pieces on top of each other, and the shrine holds.', { shot: 'right' }),
      line('oarsman', 'I am ready, anna. You go in front, and I pull.', { shot: 'right' }),
    ],
  },
  // what both of them have to say
  evening3: {
    title: 'That evening, on the ship', cast: ALL, place: place('player', ...ALL), blend: 1.2,
    shots: [
      line('player', 'Ilango. Your brother was on this island. He was the last cannibal. I killed him.', { shot: 'close', hands: false, after: 1.4 }),
      line('ship_master', 'Ponnan was alive all this time?', { shot: 'close', hands: false, after: 1.2 }),
      line('player', 'The spirit had him. He did not know his own name. But he was singing the rowing song.', { shot: 'right', hands: false, after: 1.2 }),
      line('ship_master', 'Did he sing it badly?', { shot: 'close', hands: false, after: 1.2 }),
      line('player', 'Very badly. Here is his bracelet.', { shot: 'right', hands: false, after: 1.6 }),
      line('ship_master', 'Then the spirit killed my brother, not you. Thank you for telling me yourself.', { shot: 'close', hands: false, after: 1.4 }),
      lights(6.5, [{ t: 0.8, say: { who: 'oarsman', text: 'One light for everybody who lived on this island. And one for Ponnan.' } }]),
      line('helmsman', 'I have to tell you something too. I lied to all of you.', { shot: 'right', hands: false, after: 1 }),
      line('helmsman', 'I told you the cannibals killed my whole crew. That is not true.', { shot: 'right' }),
      line('helmsman', 'Our captain, Kadamban, killed the last cannibal himself. Nobody was left to rebuild the shrine. So he became one.', { shot: 'close' }),
      line('helmsman', 'He put me in the small boat and saved my life. He is on the next island. He is their king.', { shot: 'close', hands: false, after: 1.2 }),
      line('helmsman', 'The song is his. He made it for us boys, because we were afraid at night.', { shot: 'close', hands: false, after: 1.2 }),
      line('player', 'You were a child. Tomorrow we finish it together.', { shot: 'right', hands: false, after: 1 }),
      line('ship_master', 'Sing it, Sattan. I want to hear it now.', { shot: 'close', hands: false, after: 1 }),
      lights(9, [{ t: 0.6, say: { who: 'helmsman', text: 'Pull, brother, pull, the sea is dark and wide. Pull, brother, pull, there are others at your side.' } }]),
    ],
  },
  king_arrival: {
    cast: ALL, place: place('helmsman', 'ship_cook'), blend: 1.4,
    shots: [
      over('ship_master', 'This is the last island. The king lives in the great temple at the top.', beach),
      line('ship_master', 'Break through his two gates and kill him. When he is dead, we all come up and drag the crystal lingam together.', { shot: 'left' }),
      line('ship_cook', 'I am coming too. I am bringing the big ladle.', { shot: 'low' }),
      line('helmsman', 'When you kill him, the spirit goes into you, as it went into him. But he was alone. You are not.', { shot: 'close', hands: false, after: 1 }),
      line('oarsman', 'We will be right behind you, anna.', { shot: 'right' }),
    ],
  },
  // in the court of the great temple
  king_meets: {
    cast: ['cannibal_king'], dark: false, blend: 1.0,
    shots: [
      { dur: 3.2, ease: 'smooth', from: { at: { who: 'cannibal_king', off: [7.5, 1.0, 2.6] }, look: { who: 'cannibal_king', off: [0, 1.5, 0] }, fov: 34 }, to: { at: { who: 'cannibal_king', off: [4.4, 1.1, 1.6] }, look: { who: 'cannibal_king', off: [0, 1.6, 0] }, fov: 34 }, cues: [] },
      line('cannibal_king', 'You killed them on every island. I felt each one die.', { shot: 'low', hands: false }),
      line('cannibal_king', 'I was a captain once. I killed the last one too, to save my crew. Look at me now.', { shot: 'close', hands: false }),
      line('player', 'Kadamban. The boy in the small boat lived. He is here. He still sings your song.', { shot: 'close', hands: false, after: 1 }),
      line('cannibal_king', 'Sattan is alive? The song. I say it every night, to stay a man. But I have lost the last line. How does it end?', { shot: 'close', hands: false, after: 1.2 }),
      line('player', 'Pull, brother, pull, we all go home tonight.', { shot: 'close', hands: false, after: 1.6 }),
      line('cannibal_king', 'Yes. That was it. Now be quick, soldier. I am very hungry, and I cannot stop it.', { shot: 'low', hands: false, after: 0.8 }),
    ],
  },
  evening4: {
    title: 'The next morning, on the ship', cast: ALL, place: place('player', ...ALL), blend: 1.4,
    shots: [
      over('oarsman', 'Listen! There are birds on every island!'),
      line('helmsman', 'I buried Kadamban next to the temple. I told him his crew came back.', { shot: 'close', hands: false, after: 1.2 }),
      line('ship_cook', 'I put a big bowl of rice on his grave. He was hungry for fifty years.', { shot: 'right', hands: false, after: 1.4 }),
      line('ship_master', 'I threw Ponnan\'s bracelet into the sea. He always liked the sea more than me.', { shot: 'close', hands: false, after: 1.2 }),
      line('oarsman', 'We put our hands on the temple wall, in red. Five hands, and all five are alive.', { shot: 'right', after: 0.8 }),
      line('oarsman', 'What will you do now, anna?', { shot: 'right' }),
      line('player', 'No. I am going home to build a temple with my father. Come with me.', { shot: 'left', hands: false, after: 0.9 }),
      line('ship_master', 'Raise the sail! And sing, all of you. Badly.', { shot: 'left', clip: 'point_forward' }),
      line('oarsman', 'Pull, brother, pull, the rice is hot and white!', { shot: 'right', after: 0.3 }),
      beach(8, [{ t: 0.5, say: { who: 'helmsman', text: 'Pull, brother, pull, we all go home tonight.' } }]),
    ],
  },
};
