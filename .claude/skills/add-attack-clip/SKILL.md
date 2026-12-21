---
name: add-attack-clip
description: Add a melee strike (or combo step) to feyji from a free KinemIQ mocap clip so it plays well and lands on the crosshair - search/download, trace the source for trim and hit, define the clip, wire character spec and item combo, rebuild, verify. Use when asked for a new attack, punch, slash, combo follow-up, or to replace an attack animation.
---

# Add an attack clip

Full runbook (commands, options, failure modes): `docs/wiki/runbooks/add-an-attack-clip.md`. Clip options:
`docs/wiki/reference/clip-spec-options.md`. How aiming works: `docs/wiki/concepts/strike-aim.md`.

1. Find: `node tools/kinemiq/kinemiq.mjs search "<words>"`. Download needs the user's cookie for this command
   only: `KQ_COOKIE='…' node tools/kinemiq/kinemiq.mjs download "<exact title>"`. Free items only.
2. Trace: `npm run trace -- "$(wslpath -w assets/anims/src/<File>.glb)"` → pick `trim`, hit mode, note pelvis dip.
3. Define in `tools/blender/lib/anim/clips.py`, register in `library.py`, wire `assets/characters/<name>/spec.py`
   (`ANIMS`, grip `motion`, IK hold) and `src/content/items.js` (`combo`, `contactAt`, `tolerance`, `recover`).
4. `npm run -s char -- <name> rig && npm run -s char -- <name> export`.
5. Verify with the `animation-audit` skill: `npm test`, filmstrip of `--action spam` (does the follow-up read as
   real, not reversed, motion?), `npm run audit:strikes -- --weapons <id>`.
6. `wiki-ingest` anything new (e.g. update `reference/combat-tuning.md`).
