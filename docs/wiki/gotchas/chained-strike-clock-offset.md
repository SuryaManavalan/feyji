---
title: Chained strikes run a step behind their animation
type: gotcha
summary: Starting a chained strike then `continue`-ing skipped its first time step; the overlay ran ahead by 1-2 steps.
tags: [combat]
code: [src/gameplay/systems/CombatSystem.js]
status: current
confidence: verified
updated: 2026-12-21
---

## Symptom
Fresh strikes landed within 2°; the same strike chained by spam was 6–8° off (a fast blade turns ~30° in 30 ms).

## Cause
A fresh strike starts and advances `t += h` in the same step; the chained path started the next strike and skipped the rest of the update, so its clock lagged the animation (which advanced that frame).

## Fix
Chain before time advances: `if (chain) start(...); a = cb.attack;` then `a.t += h` for whichever strike is current.

## Guard
strike audit compares fresh vs chained groups.

## Found
2026-12-21.
