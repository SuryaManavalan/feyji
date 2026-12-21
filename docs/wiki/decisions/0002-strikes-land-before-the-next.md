---
title: A strike always lands before the next one starts
type: decision
summary: Click spam buffers one follow-up which starts recover s after the current hit; no animation cancel before contact.
code: [src/gameplay/systems/CombatSystem.js, src/content/items.js]
status: accepted
updated: 2026-12-21
---

## Context
User: "we want fast attacks, but we shouldn't have broken animations".

## Options considered
- cancel on click (fastest, broken-looking)
- queue every click (input lag builds up)
- one buffered click, chain after the hit + per-weapon recover, crossfade

## Decision
One buffer; chain at `min(hitAt + recover, dur)`; crossfade 0.1 s; `from` entry phases for combo steps; swap cancels.

## Consequences
Max cadence is bounded per weapon (fists 0.27 s … spear 0.43 s); every swing visibly connects.

## Confirmation
tests "spam …: each lands before the next", "two clicks … queue one follow-up".
