---
name: lore-ingest
description: File world-building canon the user tells you into the lore base (docs/lore), and check it against what is there. Use whenever the user shares lore, history, peoples, gods, places, characters or backstory of the Feyji universe, settles an open lore question, or asks what is canon.
---

# Lore ingest

Conventions: `docs/lore/README.md`. The user is the author; you are the archivist.

1. **Keep the words.** Save the telling to `docs/lore/raw/YYYY-MM-DD-<topic>.md`, verbatim (speech-to-text slips may be
   fixed only where the meaning is certain). Lore only: leave out personal details and chat. Never edit it later.
2. **Read before writing:** `docs/lore/index.md`, the pages it touches, `open-questions.md`.
3. **File it** by topic, updating before creating. Canon in plain text, only what was said. Anything you infer or add
   starts with `(proposed)`. Fill "In the world" with what it means for places, props, enemies, sound, dialogue.
4. **Contradictions:** newer words from the user win. If it isn't clear that they meant to change it, put it in
   `open-questions.md` and ask. Check the game too (`src/content/dialogue.js`, `src/content/hunts.js`): list what no
   longer fits; don't change it unasked.
5. `python3 tools/wiki/lore.py index && python3 tools/wiki/lore.py lint` → 0 errors.
6. **Reply briefly:** what was filed, conflicts, and at most three questions whose answers would open up the most.
