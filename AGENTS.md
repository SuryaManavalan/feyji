# Feyji: agent guide

Browser game (Three.js + Vite, Node 22) with a headless Blender asset pipeline driven from WSL. Characters, props and
clips are built from declarative specs; the game is ECS-lite with a fixed-step simulation separate from presentation.

**Project knowledge lives in [`docs/wiki/`](docs/wiki/index.md). Start at `docs/wiki/index.md`**, or grep frontmatter for
the files you touch: `grep -rl "code: .*src/animation" docs/wiki`. Gotchas there are traps we already fell into.

## Commands
| | |
|---|---|
| dev server | `npm run dev` (Vite) |
| all fast tests | `npm test` = `test:assets` (pipeline output contract) + `test:movement` (headless sim, combos, combat) |
| strike audit (browser) | `npm run audit:strikes -- --weapons sword` (exact 60 Hz stepping; ~3 min/weapon) |
| filmstrip (browser) | `npm run film -- --weapon spear --action run --view side --out /tmp/x.png` |
| build a character | `npm run char -- <name> [stage]` (stages: tools/README.md) |
| trace a source clip | `npm run trace -- "$(wslpath -w assets/anims/src/<File>.glb)"` |
| KinemIQ clips | `node tools/kinemiq/kinemiq.mjs search <q>` / `download <title>` (free only; cookie via `KQ_COOKIE`) |
| wiki | `python3 tools/wiki/wiki.py index` / `lint` |

Browser tools need a Chromium (`CHROME=` or `npx playwright-core install chromium`) and a page that loads.

## Map
- `src/` game: layout and principles in [ARCHITECTURE.md](ARCHITECTURE.md).
- `tools/` asset pipeline: [tools/README.md](tools/README.md). `tools/audit/` browser audits, `tools/wiki/` wiki tooling.
- `assets/characters/<name>/spec.py` character specs; `assets/anims/src/` raw mocap (never edited).
- `public/models/` built output (GLB + meta JSON: the pipeline↔runtime contract).
- `tests/` headless tests. `reports/`, `research_notes/` raw research.

## Invariants
- Simulation never touches meshes/DOM; `Intent` is its only input; it times clips from meta JSON, not the GLB.
- Content is data: new characters/items/clips = specs and registry entries, not new code paths.
  Add capability as parameterized, reusable functions (charkit, Blender lib), never character-specific code.
- Every bone `procedural.postPose` touches is in `PROCEDURAL_BONES`.
- After pipeline changes: rebuild, then `npm test`. After animation/combat changes: `npm test`, and judge motion
  by eye with `npm run film` — passing numbers don't prove it looks right.
- Don't edit `src/` while a browser audit runs (Vite reloads the page).

## Rules
- Mocap: free KinemIQ library items only (never ✦ premium). A user session cookie is passed only as the `KQ_COOKIE`
  env var of one command, sent only to kinemiq.app, never written anywhere.
- Art: emulate the style (stylized-realistic MMO + pixel textures), never copy franchise names, characters or art.
- Several agent sessions may share this checkout: commit only your own files/hunks.
- After work that taught you something non-obvious, update the wiki (skill: `wiki-ingest`).
