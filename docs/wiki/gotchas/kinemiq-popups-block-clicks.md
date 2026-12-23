---
title: KinemIQ popups block the download clicks
type: gotcha
summary: A first-visit tour and "New" announcements cover the studio and every click times out; dismiss them, and pick the exact card among visible ones.
tags: [sources]
code: [tools/kinemiq/kinemiq.mjs]
related: [kinemiq-session-expires.md, ../runbooks/intake-kinemiq-clip.md]
status: current
confidence: verified
updated: 2026-12-22
---

## Symptom
`FAIL … locator.click: Timeout 30000ms exceeded`, even with a fresh cookie (so it is not [the session](kinemiq-session-expires.md)).

## Cause
The studio opens a "Welcome to KinemIQ 1 / 6 … Skip" tour, or a "New … Later" announcement, over the page. Both swallow clicks. Also, "Bow - aim" matched the "Bow - aim down" card first, and hidden duplicates of a card can't be clicked.

## Fix
`skipTour()` dismisses Skip / Later / close wherever the flow can meet one. The card picker keeps visible cards only, and takes the one with the fewest words after the title.

## Guard
On failure the log names the step (`FAIL <title> (at <step>)`). `KQ_SHOTS=<dir>` saves a screenshot of the failed page. Look at it before blaming the cookie.

## Found
2026-12-22, downloading the bow clips.
