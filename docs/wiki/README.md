# Wiki conventions

Project knowledge, compiled for agents and humans. Start at [index.md](index.md). Design rationale:
[agentic wiki conventions](sources/agentic-wiki-conventions.md). House style for what the game should look like:
[art direction](reference/art-direction.md); for movement and camera feel: [Fortnite research](sources/fortnite-movement-research.md).

## Layout
| folder | one page per | template |
|---|---|---|
| `concepts/` | subsystem: how it works | TL;DR · How it works · Invariants · Where to change it · See also |
| `pipelines/` | multi-stage asset flow | as concepts, with a stage table |
| `runbooks/` | task | TL;DR · Preconditions · Steps (copy-pasteable) · Verify · If it fails |
| `gotchas/` | trap, named after the symptom | Symptom · Cause · Fix · Guard · Found |
| `decisions/` | `NNNN-title.md` ADR, immutable once accepted (supersede with a new one) | Context · Options · Decision · Consequences · Confirmation |
| `reference/` | fact table (tuning, options, art rules) | tables |
| `sources/` | pointer to raw research in `reports/`, `research_notes/`, `assets/anims/src/` | what it is, what used it |

## Frontmatter
```yaml
---
title: Strike aim
type: concept            # concept | pipeline | runbook | gotcha | decision | reference | source
summary: one line; becomes the index entry
tags: [combat, animation]
code: [src/gameplay/combat/aim.js]   # paths the page describes: must exist; drives staleness
tests: [tests/movement-combos.mjs]   # optional
related: [melee-combos.md]           # relative paths
status: current          # draft | current | stale | superseded
confidence: verified     # verified (checked against code/tests) | observed | assumed
updated: 2026-12-21
---
```
Required: title, type, summary, status, updated; `code:` for everything but sources and decisions.

## Rules
- One topic per page, under ~150 lines. One canonical page per fact; link, don't copy. No pasted code: cite `path:symbol`.
- Update before you create (grep first). New page → `python3 tools/wiki/wiki.py index`, then a line in [log.md](log.md).
- Raw sources are never edited; `sources/` pages only point at them.
- Never write secrets (cookies, tokens) or personal details into the wiki.
- Check: `python3 tools/wiki/wiki.py lint` (0 errors). Skills: `.claude/skills/wiki-ingest`, `.claude/skills/wiki-lint`.
