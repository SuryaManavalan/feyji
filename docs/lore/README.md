# Lore conventions

The canon of the Feyji universe. Players may never be told most of it; it exists so that places, props, enemies,
sound and dialogue all come from the same world. Start at [index.md](index.md). How the game *works* is in the
[wiki](../wiki/index.md); link between the two, don't copy.

## Who decides
The user is the author. Three levels, never blurred:

| mark | meaning |
|---|---|
| plain text on a page | canon: the user said it. It traces to an entry in `raw/` |
| a line starting `(proposed)` | invented or inferred by an agent, or already in the game without the user's word. Usable, easily overturned |
| [open-questions.md](open-questions.md) | gaps and contradictions. Ask; don't fill them silently |

A proposal becomes canon only when the user says so. Newer words from the user win over older ones: update the page,
and keep both in `raw/`.

## Layout
| folder | one page per |
|---|---|
| `raw/` | telling: the user's own words, dated, never edited afterwards |
| `peoples/` | people, tribe, civilization |
| `places/` | island, site, region |
| `history/` | era or event |
| `beliefs/` | god, spirit, rite, force |
| `characters/` | person or crew |
| `things/` | object, creature, plant, material |
| `themes/` | idea, tone or rule that runs through everything |
| `drafts/` | dialogue or design waiting for the user's reaction; never canon |

Folders appear when they have a page.

## Page
```yaml
---
title: Cannibal islanders
type: people             # people | place | history | belief | character | thing | theme
summary: one line; becomes the index entry
status: canon            # canon | mixed (has proposed lines) | proposed (nothing on it is the user's)
known: hinted            # what players learn: hidden | hinted | told
sources: [raw/2026-12-27-before-the-lore-base.md]
updated: 2026-12-27
---
```
Sections, when there is something to say: **Truth** (what is so) · **What people believe** (who thinks what, and where
they are wrong) · **In the world** (what it means for places, props, enemies, sound, light, dialogue) · **Links**.
"In the world" is the point of the whole thing: hidden lore should still leave marks a player can see.

## Rules
- One topic per page, short. One home per fact; link the rest.
- Real history and living religions are used here: note what is historical and what is invented.
- After a change: `python3 tools/wiki/lore.py index`, then `lint` (0 errors). Skill: `.claude/skills/lore-ingest`.
