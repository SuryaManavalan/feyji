---
name: animation-audit
description: Verify animation, combat or pipeline changes in feyji the way they actually fail - asset contract test, headless sim tests, filmstrips judged by eye, and the exact-step strike-aim audit. Use after touching src/animation, src/gameplay/systems/CombatSystem.js, combat/aim.js, items/tuning, Blender clip/bake/export code, or when the user reports something "looks off" in motion.
---

# Animation audit

Details and how to read results: `docs/wiki/runbooks/audit-animation.md`.

1. `npm test` — must print `0 failures` twice (assets contract, then movement/combat).
2. Look at it. `npm run film -- --weapon <id|fists> --action <idle|run|sprint|strafe|back|attack|spam|jump|slide|crouch> --view <behind|side|front> --out <scratchpad>/x.png`
   then Read the PNG. Judge: does it read as the intended motion? Popping, sliding feet, head whip, weapon
   sweep, reversed-looking motion, strikes cut short? Do several views for anything the user reported.
3. Combat or anim timing changed: `npm run audit:strikes -- --weapons <ids>` (≈3 min each). Healthy: every
   group PASS, fresh ≈ chained ≈ 2°.
4. If the page doesn't load (other in-progress work in the checkout), audit an isolated worktree:
   `git worktree add <scratchpad>/wt HEAD`, copy in the files under test, `npx vite --port 5180` there, pass
   `--url http://localhost:5180/`. Remove the worktree after.
5. Don't edit `src/` while a browser audit runs. Record anything non-obvious you found with `wiki-ingest`.
