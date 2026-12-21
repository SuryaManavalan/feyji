---
title: KinemIQ downloads time out
type: gotcha
summary: The download needs a logged-in session cookie; once the user logs out (as advised) it stops working.
tags: [sources]
code: [tools/kinemiq/kinemiq.mjs]
status: current
confidence: verified
updated: 2026-12-21
---

## Symptom
`FAIL … locator.click: Timeout` or "library frame did not open".

## Cause
The cookie is a session credential; logging out invalidates it (deliberately).

## Fix
Ask the user for a fresh cookie when downloads are needed; pass it only via `KQ_COOKIE`. `search` works without it.

## Guard
none.

## Found
2026-12-21.
