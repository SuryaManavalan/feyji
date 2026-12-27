---
title: Environment models are kits with one shared atlas
type: decision
summary: A spec describes a family of models that bake to one atlas and one GLB, and the level instances them.
tags: [world, pipeline]
code: [assets/environment, src/render/envkit.js, src/world/Scenery.js]
related: [../pipelines/environment-kits.md]
status: current
updated: 2026-12-21
---

## Context
The island needs dozens of static models, repeated hundreds of times, in the same look as the characters.

## Options considered
- one spec, atlas and GLB per model, as for characters: simple, but dozens of materials and downloads
- kits: a family per spec, one atlas, one GLB with a node per model
- buy or download assets: quick, but the style and period would not match

## Decision
Kits, built with the same sculpt-and-bake tools as characters. Colliders are declared with the model. Foliage uses one sprite atlas drawn in code, shared by all kits.

## Consequences
Few materials and draw calls, and variants cost about one line. Changing one model means rebaking its whole kit, which takes minutes.

## Confirmation
Six kits, 86 models, 5.7 MB in total; the island draws in 220–255 calls.
