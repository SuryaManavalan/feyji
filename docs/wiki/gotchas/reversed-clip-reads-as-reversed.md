---
title: A clip played backwards looks played backwards
type: gotcha
summary: Reversing a forehand to get a backhand hits the right spot but reads as rewound motion.
tags: [animation]
code: [tools/blender/lib/anim/clips.py]
status: current
confidence: verified
updated: 2026-12-21
---

## Symptom
User: "they look almost like a reverse motion of forward swing".

## Cause
Wind-up and follow-through swap roles; weight shifts and momentum run backwards. The eye catches it immediately.

## Fix
Use real authored motion (here: the rising cut from `Sword - slash combo`, trim 0.54–1.0, `hit='front'`). `reverse=True` stays available for non-momentum motion only.

## Guard
judge new clips by eye with `npm run film`.

## Found
2026-12-21 (user report).
