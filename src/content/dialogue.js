// What people say (data; gameplay/systems/DialogueSystem.js runs it, ui/DialogueView.js shows it).
// A tree: { name, role, start: [entry...], nodes: {id: node}, barks: [{if, lines}], hurt: [lines] }
//   start   where a talk begins: the first entry {if, to} whose condition holds (one without `if` always does)
//   node    { say: text | [pages], set, do, to, options }. Without options it goes on to `to`, or the talk is over
//   option  { text, to (none = goodbye), if, once (gone after it was chosen), set, do }
//   barks   called out as the player comes near: from the first entry whose condition holds
//   hurt    called out when the player hits them (nobody on our side can be hurt)
// Conditions (all must hold): phase: name | [names] (the hunt: hunting, build, won), killed / left: [min, max] (null = open),
//   flag / not: name | [names] (set by `set`, kept for the whole game), hurt: true (under 60% health), low: {pebble: 10} (fewer than)
// Effects (`do`): heal: hp, feed: n (n more health for good), ammo: {pebble: n}, shop: true (it opens when the talk is over). More kinds: EFFECTS in the system.
// Words of address: ayya = sir, anna = elder brother, thambi = little brother, thaatha = grandfather. Plain ASCII: the voices read it.
import { STORY_TALK } from './story/talk.js';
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
      first: { set: 'met_master', say: ['The king sent us to clear this island. The people who live here are cannibals. They kill sailors and eat them.', 'Three merchant boats stopped here for water. The cannibals killed everyone on board.'], to: 'ask' },
      again: { say: 'You are still here. The cannibals are still alive. What do you need to know?', to: 'ask' },
      going: { say: 'You have killed some of them already. Good. There were eight. What do you need?', to: 'ask' },
      nearly: { say: 'Only a few cannibals are left. When the last one is dead, go straight to the shrine. What do you need?', to: 'ask' },
      ask: { say: 'Ask, then. Quickly.', options: [
        { text: 'What are my orders?', to: 'orders' },
        { text: 'Where do I find them?', to: 'where' },
        { text: 'Who lives here?', to: 'who', once: true },
        { text: 'Why did we really come?', to: 'why', if: { flag: 'heard_who' } },
        { text: 'I am going.', to: 'bye' },
      ] },
      orders: { say: ['First, kill the cannibals. There are eight of them on this island. Kill all eight.', 'Second, rebuild the shrine. Take the Shiva lingam from the stone yard and set it in its base in the temple.', 'An evil spirit on this island turns people into cannibals. The shrine traps it. Without the shrine, it all starts again.'], to: 'more' },
      where: { say: ['Follow the path up from the beach. You come to the stone yard first. The lingam is there.', 'Their camp is further on, on the other side of the island. The temple is inland, past the trees. Look for them in both.'], to: 'more' },
      who: { set: 'heard_who', say: ['Our own ancestors lived here first. They built the temple. They left hundreds of years ago.', 'Then tribes from the nearby islands moved in. The spirit turned them into cannibals. Some wear masks made of faces.'], to: 'more' },
      why: { say: ['The king wants every island in this chain cleared, with a working shrine on each. This one is the first.', 'I have my own reason too. My brother was on one of those merchant boats. The cannibals killed him. Do not tell the crew.'], set: 'knows_brother', to: 'more' },
      more: { say: 'What else?', options: [
        { text: 'My orders, once more.', to: 'orders' },
        { text: 'Tell me the way again.', to: 'where' },
        { text: 'Who lives here?', to: 'who', once: true },
        { text: 'Why did we really come?', to: 'why', if: { flag: 'heard_who', not: 'knows_brother' } },
        { text: 'That is all.', to: 'bye' },
      ] },
      bye: { say: 'Come back walking. I have no wish to carry you.' },
      build: { say: 'All eight are dead. Now rebuild the shrine, quickly. The spirit is still loose until you do.', options: [
        { text: 'What about the stone?', to: 'stone' },
        { text: 'Your brother can rest now.', to: 'brother', if: { flag: 'knows_brother' }, once: true },
        BYE,
      ] },
      stone: { say: ['The lingam is in the stone yard, near where the path comes up. Put your weapons away and hold it with both hands.', 'Drag it along the path to the temple. Set it in the round base in the middle. Then the shrine is whole.'] },
      brother: { say: ['...', 'He laughed at everything, that one. He would have laughed at this too. Thank you.'] },
      won: { say: ['You did it. The cannibals are dead, and the spirit is trapped under the shrine. This island is safe.', 'There are more islands like this one. We do the same on each of them.'], options: [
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
        { text: 'Do the cannibals cook well?', to: 'rivals', once: true },
        { text: 'I found pepper. Here.', to: 'found', if: { flag: 'found_food', not: 'fed_here' } },
        { text: 'What do you have for sale?', to: 'shop' },
        { text: 'Later, anna.', to: 'bye' },
      ] },
      eat: { do: { heal: 100 }, say: ['Rice, tamarind, a little dried fish. Eat, eat! Chew!', 'There. Now you have some colour again.'], to: 'more' },
      menu: { say: ['Fish and tamarind. Yesterday it was tamarind and fish. Tomorrow, who knows? I am an artist.', 'If you find pepper on this island, bring me pepper. Forget the cannibals. Pepper.'], to: 'more' },
      afraid: { say: ['Of course I am afraid! They eat people, and I am the fattest man on this boat!', 'So I stay down here, and I keep the big ladle close.'], to: 'more' },
      found: { do: { feed: 25 }, set: 'fed_here', say: ['Pepper! Real pepper! You remembered! Nobody ever remembers what the cook says!', 'Sit. Eat this. It will make you stronger, and it finally tastes of something.'], to: 'more' },
      shop: { do: { shop: true }, say: 'I keep a few things that sailors sold me. Look, and pay what is written.' },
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
      fight: { say: ['They sneak up on you when you are not looking at them. So keep turning around.', 'With the sling, breathe out and aim for the head. My mother can do it, so you can do it.'], to: 'heavy' },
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
      first: { set: 'met_helmsman', say: ['Listen, thambi. There are no birds here. Animals stay away from this island, because of the spirit.', 'I have been here before, and I know the old stories. Ask me before you go.'], to: 'ask' },
      again: { say: 'What do you want to know, thambi?', to: 'ask' },
      ask: { say: 'Sit, if you like. Old men like to be asked.', options: [
        { text: 'What is wrong with this island, thaatha?', to: 'place' },
        { text: 'What is the shrine for?', to: 'shrine' },
        { text: 'Is there a curse?', to: 'curse' },
        { text: 'Have you been here before?', to: 'before', if: { flag: 'heard_place' }, once: true },
        { text: 'Bless me before I go.', to: 'bless', once: true },
        { text: 'I will let you listen.', to: 'bye' },
      ] },
      place: { set: 'heard_place', say: ['An evil spirit lives on this island. It gets into people and makes them want to eat other people.', 'The old shrine used to hold it down. Long ago somebody took the lingam out, and the spirit got free.', 'After that, everyone who lived here became a cannibal.'], to: 'ask' },
      shrine: { say: ['The shrine is a prison for the spirit. When the lingam stands in its base, the spirit is trapped under it.', 'Killing the cannibals is not enough. The spirit would only make new ones.'], to: 'ask' },
      curse: { say: ['Yes. Sailors say that whoever kills the last cannibal is cursed. I do not know what the curse does.', 'So when the eighth one is dead, do not rest. Go straight to the lingam and rebuild the shrine.'], to: 'ask' },
      before: { say: ['Once, when I was younger than Maran. Eleven of us came here for water. Ten went ashore, and I stayed with the boat.', 'The cannibals killed all ten. I heard it happen. That is why I do not leave the boat.'], set: 'knows_eleven', to: 'ask' },
      bless: { do: { heal: 25 }, say: 'Come here. Lower your head. This is holy ash from home. May Shiva protect you.', to: 'ask' },
      bye: { say: 'Go well, thambi. Kill all eight, then rebuild the shrine.' },
      build: { say: ['You killed the last one. Now I understand the curse. The spirit has lost its people, so it has gone into you.', 'If you do nothing, you will become a cannibal. That is how it always starts again.', 'Rebuild the shrine now. Drag the lingam to the temple. That pulls the spirit out of you and traps it.'], options: [
        { text: 'How do I move it?', to: 'move' }, { text: 'For the eleven, thaatha.', to: 'eleven', if: { flag: 'knows_eleven' }, once: true }, BYE,
      ] },
      move: { say: 'Put your weapon away first. Take hold of the lingam and drag it along the path, from the stone yard to the temple.' },
      eleven: { say: 'Ten. I was the eleventh. But yes. For them.' },
      won: { say: ['The spirit is out of you, thambi. It is trapped under the lingam. It is not dead, but it cannot get out.', 'Now we know the rule. Whoever kills the last cannibal becomes the next one, unless the shrine is rebuilt in time.'] },
    },
    barks: [
      { if: { phase: 'won' }, lines: ['Listen! The birds are back!'] },
      { if: { phase: 'build' }, lines: ['The shrine, thambi! Quickly!'] },
      { lines: ['Talk to me before you go ashore.', 'There are no birds on this island.', 'Slowly, slowly. The deck is wet.'] },
    ],
    hurt: ['You strike an old man?', 'Hm. My mother hit harder.'],
  },
  ...STORY_TALK,                                              // the later islands: 'island.tree'
};
