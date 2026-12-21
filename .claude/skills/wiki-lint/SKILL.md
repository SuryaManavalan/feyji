---
name: wiki-lint
description: Health-check the project wiki (docs/wiki): broken links, missing code paths, pages not in the index, orphans, oversized and possibly stale pages, then a semantic pass for contradictions and duplicates. Use when asked to lint/audit/clean up the wiki or docs, before a release, or every few dozen commits.
disable-model-invocation: true
---

# Wiki lint

1. Mechanical: `python3 tools/wiki/wiki.py lint`. Fix every ERROR. For warnings:
   - *possibly stale*: re-read the page against its `code:` paths; fix claims, bump `updated` (and set
     `confidence: verified` only if checked). If you can't verify now, set `status: stale`.
   - *orphan*: link it from the most related page (and back), or fold it into one.
   - *over 200 lines*: split by topic.
2. Semantic (read, don't skim): spot-check 3–5 `confidence: verified` claims against the code/tests; look for
   two pages stating the same fact (merge to one canonical page + links), pages contradicting each other or
   AGENTS.md, and concepts mentioned without a page (create or note in the log).
3. `python3 tools/wiki/wiki.py index`, then append `## [YYYY-MM-DD] lint | <summary>` to `docs/wiki/log.md`.
