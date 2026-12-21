---
title: Browser audits die mid-run
type: gotcha
summary: Editing src/ while an audit runs makes Vite reload the page; other sessions' half-finished work can also stop the page loading.
tags: [testing]
code: [tools/audit/harness.mjs]
status: current
confidence: verified
updated: 2026-12-21
---

## Symptom
"Execution context was destroyed" / "game did not load … Unexpected token '<'" (a missing JSON served as index.html).

## Cause
Vite full-reloads on source edits; several agent sessions may share one checkout, and a missing `public/models/...json` falls back to index.html.

## Fix
Do not edit during an audit, or audit an isolated worktree: `git worktree add` at HEAD, copy only the files under test, serve it, `--url http://localhost:<port>/`.

## Guard
harness reports page errors with the load failure.

## Found
2026-12-21.
