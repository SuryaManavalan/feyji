# Agentic wiki conventions: design brief (Dec 2026)

This brief covers how to write docs that coding agents (and humans) read, navigate and maintain inside a repo. Sources are primary where possible. **[spec]** marks an established, documented convention. **[emerging]** marks a pattern that is public but informal. **[proposal]** marks my own recommendation, which no source prescribes.

---

## 1. Instruction files: AGENTS.md, CLAUDE.md, Cursor rules, Copilot

| File | Who reads it | Nesting / precedence | Size guidance | Adoption |
|---|---|---|---|---|
| `AGENTS.md` | Codex, Jules, Gemini CLI, Aider, goose, opencode, Zed, Warp, VS Code, Devin, Junie, Amp, Cursor, Copilot cloud agent, Windsurf, Claude Code (v2.1.277+) | One per directory. The **nearest file wins**. Explicit chat prompts override all of them. | None set. Treat it as a "README for agents". | 60k+ OSS repos per the site. Stewarded by the Agentic AI Foundation (Linux Foundation). **[spec]** |
| `CLAUDE.md` (+ `.claude/CLAUDE.md`, `CLAUDE.local.md`) | Claude Code | Files at or above the working dir load at launch. Subdirectory files load **on demand**, when Claude reads or edits a file there. `@path` imports work, resolve relative to the importing file and recurse up to **4 hops**. Paths in backticks are not imported. | **Under 200 lines per file.** Imports help organization but cost the same context. | Claude Code native **[spec]** |
| `.claude/rules/*.md` | Claude Code | Recursive. A `paths:` glob in frontmatter scopes a rule so it loads only when matching files are touched. | One topic per file | **[spec]** |
| Auto memory `MEMORY.md` | Claude Code (Claude writes it) | Per repo | The first **200 lines / 25 KB** load each session | **[spec]** |
| `.cursor/rules/*.mdc` | Cursor | Frontmatter fields: `description`, `globs`, `alwaysApply`. Four modes: always, intelligent (by description), by glob, manual (@-mention). Subfolders are allowed. Plain `.md` files with no frontmatter are ignored. Precedence: Team > Project > User. | **Under 500 lines.** Split into composable rules. | Cursor native. AGENTS.md is supported at the root and in subdirectories. **[spec]** |
| `.github/copilot-instructions.md` + `.github/instructions/*.instructions.md` (`applyTo:` globs, optional `excludeAgent`) | GitHub Copilot | All applicable sets are merged (personal > repo > org). Nested `AGENTS.md` uses the nearest file. A single root `CLAUDE.md`/`GEMINI.md` is also accepted. | No hard limit stated | **[spec]** |

**Claude Code vs AGENTS.md interplay (important):** by default, Claude Code reads `AGENTS.md` only when there is **no** `CLAUDE.md`/`CLAUDE.local.md` at or above the working directory. The setting `claude-md-and-agents-md` loads both. The portable pattern is to make `AGENTS.md` canonical and add a short `CLAUDE.md` that contains `@AGENTS.md` plus any Claude-only notes. Claude Code de-duplicates a file that is imported this way.

**What goes in them (consensus across all vendors):** build/test/run commands, a repo map, code style, invariants ("never do X"), PR/commit rules, and pointers to deeper docs. The Claude docs advise against putting multi-step procedures or area-specific detail here. Those belong in a **skill** or a **path-scoped rule**. Contradictions between files make an agent pick one arbitrarily, so audit them periodically. Claude Code ships `/doctor prompt-audit` for this.

Note: as of this writing, `cursor.com/docs/rules` 308-redirects to `docs.grok.com/build/agents-window/rules` ("Grok Build"). That page documents the same `.cursor/rules` format. The Cursor details above come from that redirected page.

Sources: https://agents.md/ · https://code.claude.com/docs/en/memory · https://docs.github.com/en/copilot/how-tos/configure-custom-instructions/add-repository-instructions · https://cursor.com/docs/rules (→ https://docs.grok.com/build/agents-window/rules)

## 2. llms.txt / llms-full.txt

- **Format [spec]:** a markdown file at `/llms.txt` (or any subpath such as `/docs/llms.txt`; the most specific one wins). It contains:
  - an **H1 project name**, the only required element
  - a blockquote summary
  - optional detail paragraphs (H3+)
  - **H2 sections** of `[name](url): note` link lists
- Pages should also be served as `.md` (`page.html.md` or `page.md`), discoverable via `rel="alternate" type="text/markdown"`.
- Proposed by Jeremy Howard in Sep 2024. The site is now at v2.1.
- **`llms-full.txt`** (every page concatenated into one file) is a widespread *community/vendor* convention, popularized by doc platforms. The current llmstxt.org page does not define it. **[emerging]**
- **Applies to websites, not repos.** It is an inference-time map so an agent can fetch the right pages. Adoption on doc sites is broad: both code.claude.com and agentskills.io serve one, and both pages fetched for this brief pointed agents to it. Inside a repo, the agent already has the filesystem plus grep. A wiki `index.md` in llms.txt shape (H1, blockquote, H2 link lists with one-line notes) gives the same benefit. Publish an actual `llms.txt` only if the wiki is ever served as a website.

Source: https://llmstxt.org/

## 3. Skills (SKILL.md)

- **Open standard [spec]:** Agent Skills (https://agentskills.io/specification). A skill is a directory `skill-name/SKILL.md` plus optional `scripts/` (executed, not read), `references/` (read on demand) and `assets/` (templates, data).
  - Required frontmatter: `name`, max 64 chars, lowercase/digits/hyphens, must match the directory name.
  - Required frontmatter: `description`, max 1024 chars. It says *what the skill does and when to use it*, with trigger keywords.
  - Optional frontmatter: `license`, `compatibility`, `metadata`, `allowed-tools` (experimental).
  - Validate with `skills-ref validate`.
- **Progressive disclosure:**
  1. About 100 tokens of metadata are always loaded.
  2. The body (under 5k tokens, **under 500 lines**) loads when the skill activates.
  3. Referenced files load only when needed. Keep references **one level deep** from SKILL.md.
- **Claude Code extensions [spec]:**
  - Locations: `.claude/skills/<name>/` (project, committed), `~/.claude/skills/` (personal), nested `<subdir>/.claude/skills/`, and plugins.
  - Extra frontmatter: `when_to_use`, `disable-model-invocation` (for side-effecting workflows), `user-invocable`, `allowed-tools`, `paths` (glob activation), `context: fork` (run in a subagent), `model`, `effort`, `hooks`, `arguments`.
  - `` !`cmd` `` injects command output into the skill. `${CLAUDE_SKILL_DIR}` gives the skill's path.
  - The description plus `when_to_use` is truncated at **1,536 chars** in the listing.
  - claude.ai and the Skills API accept only the six standard fields.
- Copilot code review also reads agent skills from the PR head branch (per the GitHub docs above).
- **Adoption:** the format is native to Claude Code, claude.ai and the API, and is published as an open standard. The exact list of other adopters was not verified here.

Sources: https://code.claude.com/docs/en/skills · https://agentskills.io/specification

## 4. LLM-wiki / agent-maintained knowledge-base patterns

**Karpathy's "LLM Wiki" (gist, 4 Apr 2026) [emerging, widely forked].** The idea is to compile knowledge once into a persistent, interlinked markdown wiki instead of re-retrieving it from raw documents (RAG) at every query. It has three layers:
1. **Raw sources**: immutable. The LLM reads them and never edits them. They remain the source of truth.
2. **Wiki**: LLM-owned pages (summaries, entity/concept pages, comparisons, a synthesis).
3. **Schema**: a `CLAUDE.md`/`AGENTS.md` that sets the conventions and workflows. The human and the LLM co-evolve it.

It defines three operations:
- **Ingest:** read a source, write a summary page, update the 10–15 related pages, update the index, append to the log.
- **Query:** read `index.md` first, then the relevant pages, then answer with citations. File good answers back into the wiki.
- **Lint:** look for contradictions, stale claims, **orphans**, concepts mentioned but missing a page, missing cross-links, and data gaps.

It also defines two special pages:
- `index.md`: a content catalog with a link and a one-line summary per page, by category.
- `log.md`: append-only, with greppable headers like `## [2026-04-02] ingest | Title`, so `grep "^## \[" log.md | tail -5` shows recent activity.

Per Karpathy, `index.md` scales to roughly 100 sources and hundreds of pages without embeddings. Suggested tools are Obsidian (graph view shows hubs and orphans), Dataview (queries frontmatter), qmd (local BM25 + vector search, CLI/MCP) and git. Many community templates exist on GitHub; they are derivative and unvetted.

Source: https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f

**Related established practices:**
- **ADRs / MADR [spec, long-standing].** MADR stands for "Markdown Any Decision Records" (since v3). Each record is one numbered file holding context, considered options, decision, consequences, status and a confirmation step. Records are immutable once accepted; a new ADR supersedes an old one. Sources: https://adr.github.io/ · https://adr.github.io/madr/
- **Runbooks and gotchas pages [convention, not formally specified].** A runbook holds imperative steps plus a "verify" step. A gotchas page records symptom → cause → fix → where it is enforced. Agents benefit most from gotchas, because those capture knowledge the code alone does not reveal.
- **Freshness discipline [emerging].** Effective practices:
  - keep pages small and single-topic
  - link pages instead of duplicating content
  - keep one canonical page per fact
  - put dates and status in frontmatter
  - run periodic lint passes
  - anchor claims to code paths and tests

  Claude's memory docs make the same points about contradictions and periodic audits.

## 5. Structure conventions (synthesis)

There is no standard frontmatter schema for wiki pages. Everything in this section is **[proposal]**, assembled from the patterns above.

- **One topic per page**, 30–150 lines. Split anything over about 200 lines. This mirrors the CLAUDE.md, skills and rules size guidance.
- **Naming:** `kebab-case.md`, with the noun first (`root-motion.md`, not `how-root-motion-works.md`). The filename should be the obvious grep term.
- **Links:** relative markdown links `[Root motion](../concepts/root-motion.md)`. They render on GitHub, and agents can follow them as paths. Obsidian can be configured to use markdown links instead of `[[wikilinks]]`, so both humans and tools can use the same files.
- **Greppable frontmatter:** use flat YAML scalars and lists, one key per line, so `grep -l "status: stale"` and `grep -rl "code: src/animation"` work.
- **Token efficiency:**
  - Put a one-line `summary` in frontmatter and a TL;DR as the first body line, so agents can stop reading early.
  - Use tables for facts.
  - No prose padding, and no copying code into pages. Link to `path:symbol` instead.
- **Verifiability:**
  - Every page lists `code:` paths and, where possible, `tests:`.
  - The lint pass checks that the paths exist and compares page `updated` dates with `git log` on those paths. A page whose code changed after its `updated` date gets flagged as possibly stale.

---

## Recommended design for this repo

**Where the repo stands:** there is no AGENTS.md or CLAUDE.md yet. Knowledge currently lives in:
- `ARCHITECTURE.md`: a good map
- `tools/README.md`: pipeline
- `research_notes/` and `reports/`: raw research
- per-user Claude auto memory, holding art direction, pipeline gotchas and animation sources. This is invisible to other tools and collaborators.

The wiki should become the shared, committed home for that knowledge.

### Layout

```
AGENTS.md                 canonical agent entry point (≤150 lines): commands, repo map, invariants, wiki pointer
CLAUDE.md                 "@AGENTS.md" + Claude-only notes (≤30 lines)
ARCHITECTURE.md           stays; becomes a hub that links into docs/wiki/concepts/
tools/README.md           stays; links to docs/wiki/pipelines/
docs/wiki/
  index.md                catalog in llms.txt shape: H1, > summary, H2 per folder, "- [Title](path): one line"
  log.md                  append-only: "## [YYYY-MM-DD] ingest|update|lint|decision | title"
  concepts/               how a subsystem works: sim/presentation split, intent, events, root-motion, layered-mixer, look/toon
  pipelines/              multi-stage flows: blender-character-build, anim-retarget-bake, glb-export, kinemiq-clip-intake
  runbooks/               imperative tasks: add-a-character, add-an-anim-clip, add-an-item, run-movement-tests
  gotchas/                one trap per page: symptom → cause → fix → guard
  decisions/              NNNN-kebab-title.md (MADR-lite), immutable once accepted
  reference/              data-ish facts: tuning tables, clip naming, art-direction rules
  sources/                pointers to raw inputs (research_notes/, reports/, external URLs), never rewritten
.claude/skills/
  wiki-ingest/SKILL.md    turn a finding, report or session learnings into wiki edits
  wiki-lint/SKILL.md      health check (+ scripts/lint_wiki.py)
  add-character/ ...      task skills whose bodies link to runbooks rather than duplicating them
.claude/rules/            optional path-scoped pointers, e.g. paths: tools/blender/** → "read docs/wiki/pipelines/…"
```

The raw layer stays where it is (`research_notes/`, `reports/`, `assets/anims/src/`). `docs/wiki/sources/` holds only one-page summaries that link to it. This keeps Karpathy's raw/compiled split without moving any files.

### Frontmatter schema [proposal]

```yaml
---
title: Root motion
type: concept            # concept | pipeline | runbook | gotcha | decision | reference | source
summary: Clip root translation is baked by the pipeline and consumed by MovementSystem, not the mixer.
tags: [animation, pipeline]
code: [src/animation/MotionData.js, tools/blender/lib/anim/bake.py]   # must exist (linted)
tests: [tests/movement-combos.mjs]                                   # optional
related: [../pipelines/anim-retarget-bake.md, ../gotchas/root-motion-double-applied.md]
status: current          # draft | current | stale | superseded
confidence: verified     # verified (checked against code/test) | observed | assumed
updated: 2026-12-21
supersedes: []           # decisions only
---
```

Required fields: `title`, `type`, `summary`, `status`, `updated`. Every type except `source` and `decision` also needs `code`.

### Page templates

**concept / pipeline**
```
TL;DR (1–2 lines)
## How it works        short; tables > prose; link path:symbol, don't paste code
## Invariants          bullets an agent must not break
## Where to change it  file → what lives there
## See also            related links
```
**runbook**
```
TL;DR · ## Preconditions · ## Steps (numbered, copy-pasteable commands) · ## Verify (command + expected output) · ## If it fails → gotchas links
```
**gotcha** (name it after the symptom: `glb-arms-twisted-after-retarget.md`)
```
## Symptom · ## Cause · ## Fix · ## Guard (test/assert/lint that now prevents it, or "none yet") · ## Found (date, commit)
```
**decision** (MADR-lite)
```
status: proposed|accepted|superseded · ## Context · ## Options considered · ## Decision · ## Consequences · ## Confirmation (how we'd know it's still honoured)
```

### Agent workflow

**Read (every task):**
1. AGENTS.md points to `docs/wiki/index.md`.
2. Grep `index.md` or the frontmatter (`grep -rl "code: .*src/animation" docs/wiki`) for pages about the files you will touch.
3. Read only those pages. Treat `confidence: assumed` and `status: stale` as hints, not facts.

**Ingest (after a task that produced learnings, or when a new report or source lands):** invoke the `wiki-ingest` skill.
1. Extract the candidate facts: new trap, procedure, decision, changed behavior.
2. For each fact, grep for an existing page first. **Update before you create.** Each fact has one canonical page; other pages link to it.
3. Create a page only for a genuinely new topic. Use the template and keep it under about 150 lines.
4. Set `updated` and `confidence`. Fill `code:`/`tests:` with paths you actually checked.
5. Add or adjust the one-line `index.md` entry. Add `related` links in both directions.
6. Append a `log.md` entry.
7. A fact that contradicts an accepted decision becomes a **new ADR**. Do not edit an accepted one.

**Lint (on demand via `/wiki-lint`, before releases, or every N commits):** `scripts/lint_wiki.py` runs the mechanical checks. The agent then does the semantic pass and appends a `lint` entry to `log.md`.

*Mechanical checks:*
- frontmatter is valid
- `code:`/`tests:` paths exist
- relative links resolve
- orphans (pages with no inbound link and not in the index)
- every page appears in the index
- pages over 200 lines
- **staleness**: `git log -1 --format=%cs -- <code paths>` is newer than `updated`, so set `status: stale` or re-verify

*Semantic pass (agent):*
- spot-check `verified` claims against the code and tests
- find contradictions between pages, and between pages and AGENTS.md
- find duplicated facts and merge them
- find concepts mentioned that have no page

### How the pieces tie together

- **AGENTS.md** is the always-loaded layer. It holds only what every session needs, plus a pointer: *"Project knowledge lives in docs/wiki/. Start at docs/wiki/index.md. After finishing work that taught you something non-obvious, run the wiki-ingest workflow."* It is cross-tool, so Codex, Copilot and Cursor get the same rules.
- **CLAUDE.md** contains `@AGENTS.md` plus Claude-specific notes. This avoids depending on Claude Code's AGENTS.md fallback or its version.
- **Nested AGENTS.md** files go in `tools/` and `src/animation/` only if their invariants are long. Each stays short and links to wiki pages.
- **Skills hold procedures; the wiki holds knowledge.** A skill such as `add-character` contains steps and scripts, and links to `runbooks/add-a-character.md` and the relevant gotchas instead of copying them. `wiki-ingest` and `wiki-lint` are the maintenance skills. Mark lint `disable-model-invocation: true` if it should run only when asked.
- **Auto memory → wiki migration:** project-relevant entries in Claude's per-user memory should be ingested into `docs/wiki/reference/` and `gotchas/` once, so they are shared and versioned:
  - art direction
  - Blender pipeline gotchas
  - animation sources
  - weapon plans

  Memory then keeps only personal preferences.
- **Optional later:** if the wiki is ever published as a site, generate `llms.txt` from `index.md`, which already has the right shape.
