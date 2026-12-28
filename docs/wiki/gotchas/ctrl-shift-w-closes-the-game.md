---
title: Ctrl + Shift + W closes the whole browser
type: gotcha
summary: Slide (Ctrl), sprint (Shift) and forward (W) together are the browser's shortcut to close the window; it looks like a crash.
tags: [input, browser]
code: [src/platform/stay.js, src/input/bindings.js]
related: [../concepts/title-and-voyage.md]
status: current
confidence: verified
updated: 2026-12-27
---

Symptom: Chrome vanishes in the middle of a fight, with no crash report and no error in the Windows log. The player was slide jumping: Ctrl + Shift + W.

A page cannot block that shortcut. `platform/stay.js`: with the mouse captured and Ctrl or Cmd down, `beforeunload` makes the browser ask first; F11 opens the page's own
full screen, where `navigator.keyboard.lock` gives Chrome's and Edge's shortcuts to the game. C slides too and is the key shown first. Don't put new held actions on Ctrl.
