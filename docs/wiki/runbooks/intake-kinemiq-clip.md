---
title: Intake a KinemIQ clip
type: runbook
summary: Find and download free mocap clips from the KinemIQ library with the user session cookie passed only via KQ_COOKIE.
tags: [animation, sources]
code: [tools/kinemiq/kinemiq.mjs, assets/anims/src]
related: [../reference/animation-sources.md, add-an-attack-clip.md]
status: current
confidence: verified
updated: 2026-12-21
---

TL;DR: `node tools/kinemiq/kinemiq.mjs search "<words>"` (anonymous, lists free items) then `KQ_COOKIE='<cookie>' node tools/kinemiq/kinemiq.mjs download "<exact title>"`.

## Preconditions
- Free items only (premium cards are marked ✦; the export panel must say "This export is free."). The tool enforces both.
- The user pastes their logged-in cookie for the session. Pass it **only** as the `KQ_COOKIE` env var of the download command. Never write it to a file, script, commit, wiki or agent memory. Remind the user to log out afterwards (that invalidates it).

## Steps
1. `node tools/kinemiq/kinemiq.mjs search "slash" "sword"` — note exact titles.
2. `KQ_COOKIE='…' node tools/kinemiq/kinemiq.mjs download "Sword - slash combo"` → `assets/anims/src/Sword_-_slash_combo.glb`.

## Verify
`OK <title> -> <file>.glb`. `NOTFOUND` = premium or a different title (search again); `FAIL … library frame did not open` = cookie expired ([gotcha](../gotchas/kinemiq-session-expires.md)).
