# Draft: first island dialogue

Status: draft for the user to react to, 2026-12-27. Everything here is (proposed). Not in the game: the live text is
`src/content/dialogue.js`. Jokes and small talk not listed here stay as they are.

**Idea.** Four people know four different pieces, and nobody says them together until it is over.
Before: a curse everyone tells differently. After the last kill: the crew react to *you*. After the shrine: the helmsman
says it plainly.

Backstory changed to fit canon: an earlier crew came here fifty years ago with Sattan as its boat boy, and another a year
ago with Ilango's brother aboard.

## Before (hunting)

### Ilango, master: the orders
- "So. The first island. The king's seal says we may cleanse it. The seal has never been here."
- "Find the ones who live here. All eight. Then the stone goes back on its seat in the temple. The same day."
- > Why the same day?
  - "It does not say. But the scribe pressed so hard there that he tore the leaf."
- > Who lives here?
  - "Our own people cut those stones, when they still lived on all these islands. We cannot build like that now."
  - "The ones here now came later, from the small islands, in small boats. They found empty houses. I would have moved in too."
- > Is there a curse?
  - "Every crew has one. A curse on the first man ashore, a curse on the last. I stopped collecting them."
- > Was there a crew before us?
  - "Last year. My brother was on it. They sent word: island clear, all dead, coming home in the morning."
  - "That was the last word they sent. Now you know, and you will not say it to the others."

### Nambi, cook: the joke that isn't
- "My aunt says the curse is in the water. My uncle says it is in the fruit. So I brought water and fruit."
- > Do the cannibals cook well? (added after his present joke)
  - "You know what bothers me? They lay out a place for each one. Like family."

### Maran, oarsman: the boast
- "They say whoever finishes an island comes home different. Different how? Richer, I think."

### Sattan, helmsman: the warning
- "The old ones knew what lives here. We only know that they knew."
- > Have you been here before?
  - "Once. I was the boy who watched the boat."
  - "Our captain was the best man I ever sailed with. Ask me about him another day."
- > What is the curse?
  - "Old men talk. Listen to one thing only. If you can help it, do not be the one who finishes it."
  - > Someone has to. / "Yes. That is what he said."

## After the last kill, before the shrine (build)

The turn. The hero is the vessel and nobody says so. Two of the **player's own answers** go wrong here, marked *: they are
reasonable, and a little off. The game never comments on them.

### Ilango
- "Stop there, thambi. That is close enough."
- "Sattan told me to say that. He would not say why."
- > All eight are dead.
  - "Then the stone. Now. Do not sit down first."
- > One of them wore an earring like yours. (if he told you of his brother)
  - "..."
  - "Which ear? No. No, do not tell me."
- > * You look tired. You should come ashore and rest.
  - "I am the master of this ship and I am standing behind a cook. Go and move the stone."

### Nambi
- "You are looking at me the way I look at a fish."
- > I am only hungry.
  - "Then here, rice. Catch. I will stay on this side of the pot."
  - "You did not even chew. You did not even taste it."
- > * I feel very well. I have never felt so clear.
  - "Good. Good! Say it from over there."

### Maran
- "Anna! You did it! Why are you... no, nothing. You are smiling. It is good that you are smiling."
- > Stay on the boat, thambi.
  - "Thaatha tied my foot to the bench. I thought it was a joke."
- > * Come and see the temple. It is quiet there.
  - "I want to. I really want to. Is that strange?"

### Sattan
- "It was you, then. The last one."
- "How do you feel?"
- > The same as always. / "Good. Keep saying that. Pull the stone and keep saying it."
- > * Better than I ever have.
  - "Yes. He said that too. With the same face."
- > What is happening to me?
  - "Nothing the stone cannot sit on. Go. If a thought comes and it sounds sensible, do not finish it."

Called out as you pass with the stone: "Do not stop, thambi!" / "Do not put it down!" / "Talk to me, anna! Say anything!"

## After the shrine (won)

### Sattan spells it out
- "There. Now it is only you in there."
- "It was in you, thambi. From the last blow until the stone came down."
- "It does not die with them. It goes to whoever is left standing."
- "Fifty years ago that was our captain. We had no stone to put back. By morning there were three of us."
- > You knew?
  - "I hoped it was only him. If I had told you, would you have swung?"
- > What is it?
  - "I do not know. The old ones did not build temples on these islands. They built lids."
- > And the next island?
  - "The same. Somebody must always be the last. Now at least we know to bring the stone first."

### Ilango
- "You are blinking again. Good. You had stopped."
- "I will write it on the chart, so the next crew reads it before they swing. Not after."

### Nambi
- "You smell terrible. Good! An hour ago you did not smell of anything at all."

### Maran
- "Anna? Say something only you would say."
- > You carry Nambi home from the toddy shop.
  - "It is you! It is him! Untie my foot!"

## Other texts
| where | now | draft |
|---|---|---|
| end screen | The spirit is banished. The islanders are dead and the shrine stands. The island is quiet. | **It is held.** The stone is back in its seat. The island is quiet. So are you. |
| shrine locked | The islanders still live. Hunt them all first. | Not yet. Some of them still live. |
| objective after the last kill | Raise the shrine: carry the lingam from the masonry yard to the temple | Bring the stone to the temple. Do not wait. |

## Needs from the game
- **The crew are far from the action.** Most players will go straight from the last kill to the stone. Sattan should come
  ashore and stand by it in the yard: a post that depends on the phase (`crew.js`, `DialogueSystem.stand`).
- **The end screen would cover the explanation.** It opens 2.5 s after the shrine is done. Hold it until Sattan has spoken,
  or put it behind "Take us home".
- One islander needs the earring. Brother or not is never confirmed.

## Check with the user
- "If a thought comes and it sounds sensible, do not finish it" and "I have never felt so clear" are the nearest this gets to
  the [hidden layer](../beliefs/the-argument.md). They hint that it persuades, never that there is an argument. Too much?
