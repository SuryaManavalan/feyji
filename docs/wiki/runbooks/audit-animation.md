---
title: Audit animation and combat
type: runbook
summary: The checks to run after touching animation, combat or the pipeline, and how to read them.
tags: [animation, combat, testing]
code: [tests/assets.mjs, tests/movement-combos.mjs, tools/audit/harness.mjs, tools/audit/strike-aim.mjs, tools/audit/filmstrip.mjs]
related: [../gotchas/realtime-screenshots-too-coarse.md, ../gotchas/vite-reload-kills-browser-audits.md]
status: current
confidence: verified
updated: 2026-12-21
---

TL;DR: `npm test` (seconds, headless) always; `npm run film` to judge motion by eye; `npm run audit:strikes` (~3 min/weapon) after combat or animation changes.

| Command | Checks | Time |
|---|---|---|
| `npm run test:assets` | GLB clip spans = meta durations, meta ↔ GLB consistency, contacts sane, prop lengths | <1 s |
| `npm run test:movement` | 71 headless sim cases: movement combos, sprint/stamina, combos & spam, strike solve, hit detection | ~20 s |
| `npm run film -- --weapon spear --action run --view side` | contact sheet of the real game at exact 60 Hz steps | ~1 min |
| `npm run audit:strikes -- --weapons sword,mace` | rendered contact vs crosshair at the exact hit, per weapon × still/run/strafe × pitch, fresh + spam | ~3 min / weapon |

Filmstrip actions: idle run sprint strafe back attack spam jump slide crouch; views: behind side front.

## Reading the strike audit
- Fresh ≈ chained ≈ 2°: healthy. Chained much worse than fresh → a clock/blend issue ([gotcha](../gotchas/chained-strike-clock-offset.md)).
- Same error at every pitch → a fixed offset (contact data, prop axis). Error growing with pitch → the pitch model ([gotcha](../gotchas/strike-pitch-follows-the-stance.md)).
- To separate pose from solve: set `tuning.attack.maxPitch = 0`, compare the rendered `hand_R` socket (character space) at the hit with `meta.contacts` — should match to millimetres.

## If it fails
The page must load: other work-in-progress in the checkout can break it ([gotcha](../gotchas/vite-reload-kills-browser-audits.md)); audit an isolated worktree with `--url`.

Load: under WSL headless Chromium renders in software (SwiftShader) whatever GL flags it gets (`gl-egl` and `GALLIUM_DRIVER=d3d12` tried, 2026-12-26), so an audit takes 11-14 cores for minutes. Cap it with `taskset -c 0-3` or run it when the machine is free. Killing an audit leaves its vite (`--strictPort`) behind: stop that too.
