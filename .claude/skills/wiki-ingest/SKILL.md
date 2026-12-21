---
name: wiki-ingest
description: Capture what a finished task taught into the project wiki (docs/wiki). Use after fixing a non-obvious bug, adding a pipeline step or tool, making a design decision, or when a new report/research lands; also when asked to "document this", "add to the wiki/knowledge base", "remember this for the project".
---

# Wiki ingest

Conventions: `docs/wiki/README.md` (layout, frontmatter, templates). Read it first if you haven't this session.

1. **List candidate facts** from the work: traps (symptom → cause → fix), procedures, decisions with alternatives,
   changed behaviour/tuning, new tools. Skip what the code or git log already says plainly.
2. **Find the canonical page for each** before writing: `grep -ril "<keyword>" docs/wiki` and
   `grep -rl "code: .*<path you touched>" docs/wiki`. Update before you create; one fact lives on one page.
3. **Write**: new pages from the template for their type, under ~150 lines, tables over prose, cite `path:symbol`
   instead of pasting code. Gotchas are named after the symptom. A change to an accepted decision = a new ADR
   that supersedes it (`decisions/NNNN-…`), never an edit.
4. **Frontmatter**: `updated: <today>`, `confidence: verified` only if you checked it against code/tests now;
   `code:`/`tests:` only with paths you looked at. Add `related` links both ways.
5. `python3 tools/wiki/wiki.py index` then append to `docs/wiki/log.md`:
   `## [YYYY-MM-DD] ingest | <title>` + 1–3 lines naming the pages.
6. `python3 tools/wiki/wiki.py lint` → 0 errors.

Never write secrets (cookies, tokens) or personal details. If AGENTS.md states something your fact contradicts,
fix AGENTS.md in the same change.
