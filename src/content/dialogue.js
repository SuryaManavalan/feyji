// What people say (data; gameplay/systems/DialogueSystem.js runs it, ui/DialogueView.js shows it).
// A tree: { name, role, start: [entry...], nodes: {id: node}, barks: [{if, lines}], hurt: [lines] }
//   start   where a talk begins: the first entry {if, to} whose condition holds (one without `if` always does)
//   node    { say: text | [pages], set, do, to, options }. Without options it goes on to `to`, or the talk is over
//   option  { text, to (none = goodbye), if, once (gone after it was chosen), set, do }
//   barks   called out as the player comes near: from the first entry whose condition holds
//   hurt    called out when the player hits them (nobody on our side can be hurt)
// Conditions (all must hold): phase: name | [names] (the hunt: hunting, build, won), killed / left: [min, max] (null = open),
//   flag / not: name | [names] (set by `set`, kept for the whole game), hurt: true (under 60% health), low: {pebble: 10} (fewer than)
// Effects (`do`): heal: hp, ammo: {pebble: n}. More kinds: EFFECTS in the system.
// Words of address: ayya = sir, anna = elder brother, thambi = little brother, thaatha = grandfather. Plain ASCII: the voices read it.
const BYE = { text: 'I should go.' };

export const DIALOGUE = {
  // ---------------------------------------------------------------- the master: what the job is, and where
  master: {
    name: 'Ilango', role: 'Master of the ship',
    start: [
      { if: { phase: 'won' }, to: 'won' },
      { if: { phase: 'build' }, to: 'build' },
      { if: { not: 'met_master' }, to: 'first' },
      { if: { killed: [5, null] }, to: 'nearly' },
      { if: { killed: [1, null] }, to: 'going' },
      { to: 'again' },
    ],
    nodes: {
      first: { set: 'met_master', say: ['So. This is the island nobody writes on their charts.', 'Three merchant boats came here for water. We found one of them. Only the boat.'], to: 'ask' },
      again: { say: 'Still here? The tide does not wait, and neither do they.', to: 'ask' },
      going: { say: 'I hear screaming from the trees, and none of it is Tamil. Good. What do you need?', to: 'ask' },
      nearly: { say: 'Only a few of them left. Do not get careless now, thambi. That is when people die.', to: 'ask' },
      ask: { say: 'Ask, then. Quickly.', options: [
        { text: 'What are my orders?', to: 'orders' },
        { text: 'Where do I find them?', to: 'where' },
        { text: 'Who lives here?', to: 'who', once: true },
        { text: 'Why did we really come?', to: 'why', if: { flag: 'heard_who' } },
        { text: 'I am going.', to: 'bye' },
      ] },
      orders: { say: ['Eight of them have eaten sailors. Those eight do not leave this island.', 'Then the shrine. The stone lies in the old yard. Put it back where it stood, and this place can sleep.'], to: 'more' },
      where: { say: ['Follow the path up from the sand. First the old stone yard, then you will smell their cooking fire.', 'The temple is on the far side, past the trees. Some of them sleep in it. Animals.'], to: 'more' },
      who: { set: 'heard_who', say: ['Once? People who cut stone better than we do. Look at the temple when you pass it.', 'Now? Pale things that wear other faces over their own. They did not build anything. They moved in.'], to: 'more' },
      why: { say: ['Hm. You listen too well for a soldier.', 'My brother was on the second boat. There. Now you know, and you will not say it to the crew.'], set: 'knows_brother', to: 'more' },
      more: { say: 'What else?', options: [
        { text: 'My orders, once more.', to: 'orders' },
        { text: 'Tell me the way again.', to: 'where' },
        { text: 'Who lives here?', to: 'who', once: true },
        { text: 'Why did we really come?', to: 'why', if: { flag: 'heard_who', not: 'knows_brother' } },
        { text: 'That is all.', to: 'bye' },
      ] },
      bye: { say: 'Come back walking. I have no wish to carry you.' },
      build: { say: 'It is quiet. For the first time since we landed, it is quiet.', options: [
        { text: 'What about the stone?', to: 'stone' },
        { text: 'Your brother can rest now.', to: 'brother', if: { flag: 'knows_brother' }, once: true },
        BYE,
      ] },
      stone: { say: ['It lies in the yard, near where the path comes up. Put your weapons away and take hold of it with both hands.', 'Drag it along the path to the temple. It belongs in the round base, in the middle.'] },
      brother: { say: ['...', 'He laughed at everything, that one. He would have laughed at this too. Thank you.'] },
      won: { say: ['You felt that? Even the birds came back.', 'I will write this island on the chart tonight. With a small temple beside it.'], options: [
        { text: 'And your brother?', to: 'brother', if: { flag: 'knows_brother' }, once: true },
        { text: 'Take us home, ayya.', to: 'home' },
      ] },
      home: { say: 'With the morning wind. Go and eat something. Nambi has been cooking since noon.' },
    },
    barks: [
      { if: { phase: 'won' }, lines: ['There he is! There he is!'] },
      { if: { phase: 'build' }, lines: ['Is it done? Come, tell me.'] },
      { if: { not: 'met_master' }, lines: ['You there. Before you go, a word.', 'Soldier! Come here a moment.'] },
      { lines: ['Watch the tree line.', 'Keep your shield up out there.'] },
    ],
    hurt: ['Have you lost your mind?', 'Do that again and you swim home!'],
  },

  // ---------------------------------------------------------------- the cook: food (health), and too much talk
  cook: {
    name: 'Nambi', role: 'Cook',
    start: [
      { if: { phase: 'won' }, to: 'won' },
      { if: { hurt: true }, to: 'hurt' },
      { if: { not: 'met_cook' }, to: 'first' },
      { to: 'again' },
    ],
    nodes: {
      first: { set: 'met_cook', say: ['Ayyo, look at you! Skin and bones. How will you fight anybody like this?', 'Nambi. I cook. I also sing, but they made me stop.'], to: 'ask' },
      again: { say: 'Back already! Good. The rice is hot, and I am bored.', to: 'ask' },
      hurt: { say: 'Ayyo, ayyo! You are leaking on my deck! Sit. Eat. No, first eat, then sit.', to: 'ask' },
      ask: { say: 'So? What will it be?', options: [
        { text: 'Give me something to eat.', to: 'eat' },
        { text: 'What are you cooking?', to: 'menu' },
        { text: 'You are not afraid here?', to: 'afraid', once: true },
        { text: 'Do the cannibals cook well?', to: 'rivals', once: true },
        { text: 'Later, anna.', to: 'bye' },
      ] },
      eat: { do: { heal: 100 }, say: ['Rice, tamarind, a little dried fish. Eat, eat! Chew!', 'There. Now you have some colour again.'], to: 'more' },
      menu: { say: ['Fish and tamarind. Yesterday it was tamarind and fish. Tomorrow, who knows? I am an artist.', 'If you find pepper on this island, bring me pepper. Forget the cannibals. Pepper.'], to: 'more' },
      afraid: { say: ['Of course I am afraid! Look at me, and look at them. To those people I am a festival.', 'So I stay on the boat, and I keep the big ladle close.'], to: 'more' },
      rivals: { say: ['I smelled their pot when the wind turned. No salt. No onion. Nothing!', 'It is bad enough to eat people, but to boil them plain? No. No respect for the work.'], to: 'more' },
      more: { say: 'What else can I do for you?', options: [
        { text: 'More food.', to: 'eat', if: { hurt: true } },
        { text: 'You are not afraid here?', to: 'afraid', once: true },
        { text: 'Do the cannibals cook well?', to: 'rivals', once: true },
        { text: 'Nothing. Thank you, anna.', to: 'bye' },
      ] },
      bye: { say: 'Go, go. And do not let them cook you before I do!' },
      won: { say: ['You smell terrible, and I have never been so happy to see anybody.', 'Tonight, a proper meal. I opened the good jar. Do not tell Ilango there is a good jar.'], options: [
        { text: 'Is there pepper in it?', to: 'pepper' }, { text: 'I will be there.', to: 'bye2' },
      ] },
      pepper: { say: 'He remembers! Now I am crying into the rice. Fine. It needed salt.' },
      bye2: { say: 'You had better. I made enough for eight, and seven of that is mine.' },
    },
    barks: [
      { if: { phase: 'won' }, lines: ['Come and eat! It is a festival!'] },
      { if: { hurt: true }, lines: ['Ayyo! You are bleeding! Come here!', 'What did they do to you? Come, eat!'] },
      { lines: ['Hot rice! Who wants hot rice?', 'Careful of the jars, please.', 'Hungry? You look hungry.'] },
    ],
    hurt: ['Ow! Not the belly!', 'Ayyo! I only cook!'],
  },

  // ---------------------------------------------------------------- the oarsman: pebbles, and how to fight
  oarsman: {
    name: 'Maran', role: 'Oarsman',
    start: [
      { if: { phase: 'won' }, to: 'won' },
      { if: { not: 'met_oarsman' }, to: 'first' },
      { if: { killed: [3, null], not: 'told_three' }, to: 'impressed' },
      { to: 'again' },
    ],
    nodes: {
      first: { set: 'met_oarsman', say: ['Anna! Six days I pulled that oar next to you, and you slept through five.', 'I wanted to come ashore with you. Ilango said no. Somebody has to push the boat back in.'], to: 'ask' },
      again: { say: 'Need a hand with something, anna?', to: 'ask' },
      impressed: { set: 'told_three', say: 'Three of them! I counted the screams. Three! Did you do the one with the sword, or the one with the stone?', to: 'ask' },
      ask: { say: 'Tell me.', options: [
        { text: 'I need stones for my sling.', to: 'pebbles', if: { low: { pebble: 30 } } },
        { text: 'Any advice for a fight?', to: 'fight' },
        { text: 'How did you get so strong?', to: 'strong', once: true },
        { text: 'Stay by the boat, thambi.', to: 'bye' },
      ] },
      pebbles: { do: { ammo: { pebble: 20 } }, say: ['Round ones, from the river at home. I was saving them for birds.', 'If you run out, dig in the ground with your spear. There are always a few.'], to: 'ask' },
      fight: { say: ['They are fast, and they do not like to be looked at. Look away, and they come closer. Then turn around.', 'With the sling, breathe out and aim for the head. My mother can do it, so you can do it.'], to: 'heavy' },
      heavy: { say: 'And take the big hammer to anything made of stone. A sword only gets you a broken sword.', to: 'ask' },
      strong: { say: ['Rowing. Climbing the mast. Carrying Nambi home from the toddy shop.', 'Mostly that last one.'], to: 'ask' },
      bye: { say: 'I will not move. If you shout, I am coming, and Ilango can shout too.' },
      won: { say: ['You did it! All of them! And the stone too?', 'They will sing about this at home. I will tell them I was there. Near there. On the boat.'], options: [
        { text: 'You kept the boat safe.', to: 'safe' }, { text: 'Next time you come with me.', to: 'next' },
      ] },
      safe: { say: 'I did, no? Nobody ate the boat. Not one plank!' },
      next: { say: 'Anna! I am holding you to that. In front of witnesses!' },
    },
    barks: [
      { if: { phase: 'won' }, lines: ['Anna! You did it!'] },
      { if: { low: { pebble: 8 } }, lines: ['Out of stones, anna? I have some.'] },
      { lines: ['Anna! All well?', 'This rope is older than I am.', 'I can hear drums. Can you hear drums?'] },
    ],
    hurt: ['Hey! Anna! It is me!', 'Ha! Is that all?'],
  },

  // ---------------------------------------------------------------- the helmsman: the old stories, and the shrine
  helmsman: {
    name: 'Sattan', role: 'Helmsman',
    start: [
      { if: { phase: 'won' }, to: 'won' },
      { if: { phase: 'build' }, to: 'build' },
      { if: { not: 'met_helmsman' }, to: 'first' },
      { to: 'again' },
    ],
    nodes: {
      first: { set: 'met_helmsman', say: ['Hm. Quietly, thambi. I am listening.', 'Fifty years I have steered by birds and stars. Here there are no birds. Do you hear it? Nothing.'], to: 'ask' },
      again: { say: 'You walk like a man with questions.', to: 'ask' },
      ask: { say: 'Sit, if you like. Old men like to be asked.', options: [
        { text: 'What is this place, thaatha?', to: 'place' },
        { text: 'What is the shrine for?', to: 'shrine' },
        { text: 'Have you been here before?', to: 'before', if: { flag: 'heard_place' }, once: true },
        { text: 'Bless me before I go.', to: 'bless', once: true },
        { text: 'I will let you listen.', to: 'bye' },
      ] },
      place: { set: 'heard_place', say: ['My teacher called it the island with its mouth open. We always passed it at night, with the lamps out.', 'Somebody lifted the stone from its seat, long ago. After that, the people changed. That is the story.'], to: 'ask' },
      shrine: { say: ['A lamp for the whole island, if you like. Out for a hundred years.', 'The stone is in the yard. When the last of those poor devils is gone, bring it home. Not before. It would not stay.'], to: 'ask' },
      before: { say: ['...', 'Once. I was younger than Maran. Eleven of us went for water. I was the one who stayed with the boat.', 'So I stay with the boat. You understand.'], set: 'knows_eleven', to: 'ask' },
      bless: { do: { heal: 25 }, say: 'Come here. Lower your head. There. Ash from home. Now go, and look behind you more than in front.', to: 'ask' },
      bye: { say: 'Go well. Come back the same way, if you can.' },
      build: { say: ['A bird. Just now, over the temple. Did you see it?', 'They are gone, then. Bring the stone home, thambi. It has waited long enough.'], options: [
        { text: 'How do I move it?', to: 'move' }, { text: 'For the eleven, thaatha.', to: 'eleven', if: { flag: 'knows_eleven' }, once: true }, BYE,
      ] },
      move: { say: 'With empty hands. It will not come to a man holding a weapon. Pull it along the path, slowly, and it will help you.' },
      eleven: { say: 'Ten. I was the eleventh. But yes. For them.' },
      won: { say: ['Listen. Frogs, birds, that stupid lizard. All of it at once!', 'I did not think I would hear this place breathe again. Come, thambi. Let me show you how to steer.'] },
    },
    barks: [
      { if: { phase: ['build', 'won'] }, lines: ['Listen! Birds!'] },
      { lines: ['The wind is wrong here.', 'Hm. No birds.', 'Slowly, slowly. The deck is wet.'] },
    ],
    hurt: ['You strike an old man?', 'Hm. My mother hit harder.'],
  },
};
