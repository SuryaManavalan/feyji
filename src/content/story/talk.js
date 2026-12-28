// What the crew say on the later islands (data; the format is in content/dialogue.js). The trees are named island.tree: content/crew.js picks
// them. A flag that must last over the islands is listed in content/voyage.js KEPT. All of it is (proposed).
const BYE = { text: 'I should go.' };
// the cook's part that is the same everywhere: he heals, and cooks what is brought to him (each new thing makes the hero stronger for good)
const cook = (first, extra = {}, talk = []) => ({
  name: 'Nambi', role: 'Cook',
  start: [{ if: { phase: 'won' }, to: 'won' }, { if: { hurt: true }, to: 'hurt' }, { if: { not: 'met_cook' }, to: 'first' }, { to: 'again' }],
  nodes: {
    first: { set: 'met_cook', say: first, to: 'ask' },
    again: { say: 'Hungry? Of course you are hungry.', to: 'ask' },
    hurt: { say: 'You are bleeding again. Sit. Eat. Then you can go back and hit somebody.', to: 'ask' },
    ask: { say: 'What do you need?', options: [
      { text: 'Give me something to eat.', to: 'eat' },
      { text: 'I found this. Can you cook it?', to: 'found', if: { flag: 'found_food', not: 'fed_here' } },
      { text: 'What do you have for sale?', to: 'shop' },
      ...talk,
      { text: 'Nothing. Thank you, anna.', to: 'bye' },
    ] },
    eat: { do: { heal: 1000 }, say: 'Rice, fish and tamarind. Chew it. There, now you look alive.', to: 'ask' },
    found: { do: { feed: 25 }, set: 'fed_here', say: ['Where did you find this? I have not had any of this since home!', 'Give me a moment. Here. Eat this. It will make you stronger, and I do not only say that because I am proud of it.'], to: 'ask' },
    shop: { do: { shop: true }, say: 'I keep a few things that sailors sold me. Look, and pay what is written.' },
    bye: { say: 'Come back hungry!' },
    won: { say: 'You did it! Go and rest. I am cooking for everybody tonight.' },
    ...extra,
  },
  barks: [{ if: { hurt: true }, lines: ['You are bleeding! Come and eat!'] }, { lines: ['Hot rice! Who wants rice?', 'If you find good food on the island, bring it to me!'] }],
  hurt: ['Ow! I only cook!'],
});

export const STORY_TALK = {
  // ---------------------------------------------------------------- the second island
  'second.master': {
    name: 'Ilango', role: 'Master of the ship',
    start: [{ if: { phase: 'won' }, to: 'won' }, { if: { flag: 'freed' }, to: 'freed' }, { to: 'ask' }],
    nodes: {
      ask: { say: 'Find Maran. Go now. What do you need to know?', options: [
        { text: 'Where did he go?', to: 'where' }, { text: 'What is different about these cannibals?', to: 'enemy' },
        { text: 'Why did he go alone?', to: 'why', once: true }, { text: 'I will bring him back.', to: 'bye' }] },
      where: { say: ['His footprints go up the path from the beach. There is a gorge in the middle of this island, with a big dead tree at the edge.', 'Take the axe. If you cut that tree, it falls across the gorge and you can walk over it.'], to: 'ask' },
      enemy: { say: ['On the first island they ran away from you. Here they come at you in groups.', 'Do not let them surround you. A sword or an axe hits several at once. The club pushes a big one back.'], to: 'ask' },
      why: { say: 'Because I told him no in front of everybody. That is my fault, and I will tell him so when he is back.', to: 'ask' },
      bye: { say: 'Bring him back alive. The shrine can wait for that.' },
      freed: { say: 'You found him! Good. Now finish the cannibals and rebuild the shrine. Let him help you with the stone.' },
      won: { say: 'Both of you are back, and the shrine is whole. That is a good day.' },
    },
    barks: [{ if: { flag: 'freed' }, lines: ['Maran! You are alive!'] }, { lines: ['Any sign of Maran?', 'Find him, please.'] }],
    hurt: ['Not me! Go and find Maran!'],
  },
  'second.cook': cook(['Maran did not eat his breakfast. That boy never misses breakfast.', 'Bring him back. I have already cooked for him.']),
  'second.helmsman': {
    name: 'Sattan', role: 'Helmsman',
    start: [{ if: { phase: 'won' }, to: 'won' }, { if: { phase: 'build' }, to: 'build' }, { to: 'ask' }],
    nodes: {
      ask: { say: 'Yes, thambi?', options: [
        { text: 'Is Maran still alive?', to: 'alive', if: { not: 'freed' } }, { text: 'Do I have to rebuild the shrine at once here too?', to: 'rule' },
        { text: 'Why do you never go ashore?', to: 'ashore', once: true }, { text: 'Bless me before I go.', to: 'bless', once: true }, BYE] },
      alive: { say: 'I think so. They keep people in a cage for a day before they eat them. So you have until tonight.', to: 'ask' },
      rule: { say: 'Yes. When the last cannibal dies, the spirit goes into you. Drag the lingam to the temple quickly, and it is pulled out again.', to: 'ask' },
      ashore: { say: 'I went ashore on one of these islands once, when I was a boy. I do not want to talk about it.', set: 'asked_sattan', to: 'ask' },
      bless: { do: { heal: 25 }, say: 'May Shiva protect you, and that foolish boy too.', to: 'ask' },
      build: { say: 'They are all dead, and the spirit is in you now. The lingam is in the stone yard. Drag it to the temple with Maran. Hurry.' },
      won: { say: 'It is out of you. Sit down for a while, thambi.' },
    },
    barks: [{ if: { phase: 'build' }, lines: ['The shrine! Quickly!'] }, { lines: ['Look for the cage, thambi.', 'He is only nineteen.'] }],
    hurt: ['Stop that.'],
  },
  'second.oarsman': {
    name: 'Maran', role: 'Oarsman',
    start: [{ if: { phase: 'won' }, to: 'won' }, { if: { not: 'freed' }, to: 'caged' }, { if: { phase: 'build' }, to: 'build' }, { to: 'ask' }],
    nodes: {
      caged: { say: 'Break the cage, anna! Hit it with something heavy!' },
      ask: { say: 'I am here, anna.', options: [
        { text: 'Are you hurt?', to: 'hurt', once: true }, { text: 'What is this stone with the red hands?', to: 'hands', once: true }, { text: 'Why did you go alone?', to: 'why', once: true }, { text: 'I need stones for my sling.', to: 'pebbles', if: { low: { pebble: 30 } } },
        { text: 'Stay close to me.', to: 'bye' }] },
      hurt: { say: 'A few bruises. They were waiting until I was thirsty enough to stop shouting.', to: 'ask' },
      hands: { say: ['These people put a red hand on everything that belongs to them. There is one on the cage too.', 'So everybody they locked in here took the paint and put their own hand on this stone. There were twenty-one.', 'This morning I put mine there too. I do not belong to them.'], options: [
        { text: 'Put my hand next to his.', to: 'both', set: 'red_hand' }, { text: 'Yours is the last one, thambi. I promise.', to: 'last' }] },
      both: { say: 'Now there are two of us on it. And we are both walking away.', to: 'ask' },
      last: { say: 'Then I am glad it is a big one. People will see it.', to: 'ask' },
      why: { say: ['I wanted to kill one, so that Ilango would let me fight with you.', 'I met three of them. I did not even lift my spear. I just froze.'], to: 'froze' },
      froze: { say: 'Do not tell the others that part.', options: [
        { text: 'Everyone freezes the first time. I did too.', to: 'kind', set: 'maran_kind' }, { text: 'Then stay behind me, and learn.', to: 'learn', set: 'maran_learn' }] },
      kind: { say: 'You did? Thank you for saying that, anna.', to: 'ask' },
      learn: { say: 'I will. I am watching everything you do.', to: 'ask' },
      pebbles: { do: { ammo: { pebble: 20 } }, say: 'I picked these up in the cage. There was not much else to do.', to: 'ask' },
      build: { say: 'They are all dead. The lingam is in the yard with the cut stones. You take one end and I take the other.' },
      bye: { say: 'I am not leaving you again.' },
      won: { say: 'We did it, anna! I pulled a lingam!' },
    },
    barks: [{ if: { not: 'freed' }, lines: ['Anna! In here!'] }, { lines: ['I am with you.', 'Behind you! No, sorry. A bush.'] }],
    hurt: ['Anna! That was me!'],
  },
  // ---------------------------------------------------------------- the dark island
  'night.master': {
    name: 'Ilango', role: 'Master of the ship',
    start: [{ if: { phase: 'won' }, to: 'won' }, { to: 'ask' }],
    nodes: {
      ask: { say: 'It should have been morning hours ago. What do you need?', options: [
        { text: 'Why is it still dark?', to: 'dark' }, { text: 'Why are you sending Nambi?', to: 'nambi', once: true }, BYE] },
      dark: { say: ['The spirit holds the sun back here. The people who built the temple kept five lamps burning against it.', 'Light all five and the sun comes up. Then rebuild the shrine, so that it stays that way.'], to: 'ask' },
      nambi: { say: 'I am not sending him. He asked me. Nambi, who hides when a pot falls down. I could not say no.', to: 'ask' },
      won: { say: 'I can see your lamps from here. Well done, all three of you.' },
    },
    barks: [{ lines: ['Stay in the light.', 'Do not let that flame go out.'] }], hurt: ['Enough!'],
  },
  'night.helmsman': {
    name: 'Sattan', role: 'Helmsman',
    start: [{ if: { phase: 'won' }, to: 'won' }, { to: 'ask' }],
    nodes: {
      ask: { say: 'What is it, thambi?', options: [
        { text: 'Who lives here?', to: 'who' }, { text: 'How do I fight them?', to: 'fight' }, { text: 'Bless me before I go.', to: 'bless', once: true }, BYE] },
      who: { say: ['The same people as everywhere: they have lost their lingam, and they eat each other.', 'But these have lived without the sun for many years.', 'They see well in the dark. Light hurts their eyes.', 'The temple builders carved a great stone face here that looks east, to where the sun comes up. It has not seen the sun for years.'], to: 'ask' },
      fight: { say: ['In the dark a blade hardly touches them. So bring the light to them.', 'Run at them with your flame, or light a lamp when they stand close to it. They cannot see for a moment. Strike then.'], to: 'ask' },
      bless: { do: { heal: 25 }, say: 'May Shiva protect you, and that lamp of yours.', to: 'ask' },
      won: { say: 'I have not been so glad to see the sun since I was a boy.' },
    },
    barks: [{ lines: ['Five lamps, thambi.', 'They are watching us. Look, there.'] }], hurt: ['I am an old man!'],
  },
  'night.cook': cook(['I am coming with you. Do not argue. I have a pot of embers, and I have a ladle.', 'When your flame is low, stand next to me and I light it again.'], {
    lamp: { say: ['I kept the harbour lamp at home. One night I fell asleep, and it went out.', 'The ferry could not see the rocks. My wife was on it. Her name was Valli.'], set: 'knows_lamp', to: 'grief' },
    grief: { say: 'I have never told the others. They think I am only afraid of everything.', options: [
      { text: 'You are here. In the dark. That is not a frightened man.', to: 'brave' }, { text: 'You were tired. It was not murder.', to: 'tired' }] },
    brave: { say: 'My knees are shaking, thambi. But thank you.', to: 'ask' },
    tired: { say: 'No. But they are dead all the same. Let us light these lamps.', to: 'ask' },
    won: { say: 'Five lamps, and all of them burning. Valli would have liked this.' },
  }, [{ text: 'You kept a lamp once?', to: 'lamp', if: { flag: 'lamps_3' }, once: true }]),
  'night.oarsman': {
    name: 'Maran', role: 'Oarsman',
    start: [{ if: { phase: 'won' }, to: 'won' }, { to: 'ask' }],
    nodes: {
      ask: { say: 'I am right behind you, anna. Very close behind you.', options: [
        { text: 'I need stones for my sling.', to: 'pebbles', if: { low: { pebble: 30 } } }, { text: 'Is this how the cage was?', to: 'cage', once: true }, { text: 'Come on.', to: 'bye' }] },
      pebbles: { do: { ammo: { pebble: 20 } }, say: 'Here. I found them with my feet.', to: 'ask' },
      cage: { say: 'Darker. In the cage I could not see who was next to me. I only heard them breathing, and then I did not.', to: 'cage2' },
      cage2: { say: 'I am all right, anna. It is better when I can do something.', to: 'ask' },
      bye: { say: 'Go. I am holding on to Nambi anna.' },
      won: { say: 'The sun! I thought I would never see it again!' },
    },
    barks: [{ lines: ['Something moved. There!', 'Is your flame still burning?'] }], hurt: ['Anna! That was me!'],
  },
  // ---------------------------------------------------------------- the third island
  'third.master': {
    name: 'Ilango', role: 'Master of the ship',
    start: [{ if: { phase: 'won' }, to: 'won' }, { to: 'ask' }],
    nodes: {
      ask: { say: 'Three camps, three pieces. What do you need?', options: [
        { text: 'Where are the camps?', to: 'where' }, { text: 'What are we fighting here?', to: 'enemy' }, { text: 'Tell me about your brother.', to: 'brother', once: true }, BYE] },
      where: { say: ['The path splits before the water. One camp is on the right, behind a wooden wall. One is on the left, in the old stone houses.', 'The third is on the far side of the lagoon, on wooden platforms. The temple is in the middle of the water.'], to: 'ask' },
      enemy: { say: ['Some of them carry shields. Arrows and stones do nothing to a shield. Break it with the axe or the maul, or get behind it.', 'Others shoot darts from the platforms. Do not stand still. Shoot back with the sling.'], to: 'ask' },
      brother: { say: ['Ponnan. He was twenty-two. He laughed at everything. He sang one rowing song all day, and he sang it badly.', 'We both wore a silver bracelet from our mother. I still wear mine.'], set: 'knows_ponnan', to: 'ask' },
      won: { say: 'The shrine is whole. You are very quiet, soldier. What happened?' },
    },
    barks: [{ lines: ['Watch for the darts.', 'Three pieces. Bring all of them.'] }],
    hurt: ['Enough!'],
  },
  'third.cook': cook(['It has rained for two days. My rice is wet, my wood is wet and I am wet.', 'But I have hot soup. That is something.']),
  'third.helmsman': {
    name: 'Sattan', role: 'Helmsman',
    start: [{ if: { phase: 'won' }, to: 'won' }, { to: 'ask' }],
    nodes: {
      ask: { say: 'What is it, thambi?', options: [
        { text: 'Can a broken lingam hold the spirit?', to: 'broken' }, { text: 'You look worried.', to: 'worried', once: true }, { text: 'I found old pages. A captain wrote them.', to: 'pages', if: { flag: 'found_page' }, once: true },
        { text: 'Bless me before I go.', to: 'bless', once: true }, BYE] },
      broken: { say: 'Yes, if all three pieces stand on top of each other. Start with the foot, then the middle, then the head.', to: 'ask' },
      worried: { say: 'The next island is the last one. I know who is on it. I will tell all of you tonight. Let me find the words first.', to: 'ask' },
      pages: { say: 'Kadamban. Yes. He was my captain. Keep the pages. Please do not show them to the others yet.', to: 'ask' },
      bless: { do: { heal: 25 }, say: 'May Shiva protect you.', to: 'ask' },
      won: { say: 'Come aboard. Tonight I have to tell you something.' },
    },
    barks: [{ lines: ['The water is not deep. You can walk through it.', 'Slowly, thambi. The stones are wet.'] }],
    hurt: ['I am an old man!'],
  },
  'third.oarsman': {
    name: 'Maran', role: 'Oarsman',
    start: [{ if: { phase: 'won' }, to: 'won' }, { if: { flag: 'brother_seen' }, to: 'brother' }, { to: 'ask' }],
    nodes: {
      ask: { say: 'Which camp first, anna?', options: [
        { text: 'How do I get past the shields?', to: 'shields' }, { text: 'I need stones for my sling.', to: 'pebbles', if: { low: { pebble: 30 } } },
        { text: 'Are you scared?', to: 'scared', once: true }, { text: 'Come on.', to: 'bye' }] },
      shields: { say: 'My uncle fought men with shields. He said: break the shield, or make him swing first and then hit him.', to: 'ask' },
      pebbles: { do: { ammo: { pebble: 20 } }, say: 'Here. Flat ones, from the lagoon.', to: 'ask' },
      scared: { say: 'Yes. But last time I was scared and alone. This is better.', to: 'ask' },
      brother: { say: 'That one has Ilango\'s bracelet. It is his brother. We cannot save him, anna. Nobody has come back from it.' },
      bye: { say: 'I am right behind you.' },
      won: { say: 'You have to tell Ilango. I can stand next to you when you do it.' },
    },
    barks: [{ lines: ['My feet are wet.', 'I will take the heavy end, anna.'] }],
    hurt: ['Anna! It is me!'],
  },
  // ---------------------------------------------------------------- the king's island
  'king.master': {
    name: 'Ilango', role: 'Master of the ship',
    start: [{ if: { phase: 'won' }, to: 'won' }, { if: { phase: 'build' }, to: 'build' }, { to: 'ask' }],
    nodes: {
      ask: { say: 'This is the last one. Are you ready?', options: [{ text: 'How do I get in?', to: 'gates' }, { text: 'How do I fight the king?', to: 'king' }, { text: 'Are you all right, ayya?', to: 'ok', once: true }, { text: 'I am ready.', to: 'bye' }] },
      gates: { say: 'Two old walls cross the path. They have closed the gaps with wood and stone. Take the maul and break through.', to: 'ask' },
      king: { say: ['He has been fighting for fifty years. Watch him, block, and hit him after he swings.', 'When he changes how he fights, change your weapon.'], to: 'ask' },
      ok: { say: 'No. But I sleep better, because I know what happened to Ponnan. That is because of you.', to: 'ask' },
      build: { say: 'Four of us on the crystal. Pull together!' },
      bye: { say: 'We come up when he is dead. Shout for us.' },
      won: { say: 'It is over. I can hardly believe it.' },
    },
    barks: [{ if: { phase: 'build' }, lines: ['Pull! All together!'] }, { lines: ['We are ready when you are.'] }],
    hurt: ['Save it for the king!'],
  },
  'king.cook': cook(['I am coming ashore today. I have the big ladle, and I have eaten twice.', 'Take some food before you go up. A lot of it.']),
  'king.helmsman': {
    name: 'Sattan', role: 'Helmsman',
    start: [{ if: { phase: 'won' }, to: 'won' }, { if: { phase: 'build' }, to: 'build' }, { to: 'ask' }],
    nodes: {
      ask: { say: 'He is up there. After fifty years.', options: [
        { text: 'What was he like?', to: 'like', once: true }, { text: 'What should I tell him?', to: 'tell', once: true }, { text: 'Bless me, thaatha.', to: 'bless', once: true }, BYE] },
      like: { say: ['He gave the boys the same food as the officers. When we were afraid at night, he made up a song for us and sang it until we slept.', 'He was the best man I ever sailed with.'], to: 'ask' },
      tell: { say: 'Tell him that I lived, and that I still sing his song. The last line is: we all go home tonight.', to: 'ask' },
      bless: { do: { heal: 1000 }, say: 'May Shiva protect you. May He forgive Kadamban, and me.', to: 'ask' },
      build: { say: 'The spirit is in you now. I can see it. Hold on to the crystal, thambi. We are all here.' },
      won: { say: 'He is free. So are we.' },
    },
    barks: [{ if: { phase: 'build' }, lines: ['Hold on, thambi!'] }, { lines: ['Fifty years.'] }],
    hurt: ['Not today, thambi.'],
  },
  'king.oarsman': {
    name: 'Maran', role: 'Oarsman',
    start: [{ if: { phase: 'won' }, to: 'won' }, { if: { phase: 'build' }, to: 'build' }, { to: 'ask' }],
    nodes: {
      ask: { say: 'I wanted to go in with you. Ilango says we wait for your shout.', options: [
        { text: 'He is right this time.', to: 'right' }, { text: 'I need stones for my sling.', to: 'pebbles', if: { low: { pebble: 40 } } }, { text: 'If I turn into one of them, run.', to: 'run', once: true }, BYE] },
      right: { say: 'I know. I listen now. Mostly.', to: 'ask' },
      pebbles: { do: { ammo: { pebble: 30 } }, say: 'All the stones I have. Use them.', to: 'ask' },
      run: { say: 'No. If you turn, I will drag that crystal up there myself, and get you back.', to: 'ask' },
      build: { say: 'I have the front! Pull, anna!' },
      won: { say: 'Anna. Look at the sky.' },
    },
    barks: [{ if: { phase: 'build' }, lines: ['Pull, anna!'] }, { lines: ['Shout, and I come running.'] }],
    hurt: ['Hey!'],
  },
};
