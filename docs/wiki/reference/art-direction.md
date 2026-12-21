---
title: Art direction
type: reference
summary: Stylized-realistic late-2000s MMO look, emulated (never copied), with a Megabonk-like pixel texture pass.
tags: [art]
code: [assets/characters/chola_warrior/spec.py, src/render/look.js]
status: current
confidence: observed
updated: 2026-12-21
---

Decided 2026-12-20 (user): stylized-realistic MMO character look of the ~2011 era, emulated on purpose — never copy franchise names, characters, logos or iconography.

| Trait | Target |
|---|---|
| Polygon budget | hero ~8–12k tris, other NPCs ~5–8k; detail from textures and silhouette |
| Materials | painted-ish baked diffuse with AO/spec baked in, normal maps, 2k colour textures |
| Shapes | layered armor and cloth, slightly exaggerated proportions; visible folds, wear, weight |
| Light | warm rim lighting, bloom on emissive parts |
| Pixel pass | post-bake: downscale + palette quantize + nearest sampling, tunable per character (`STYLE['pixel']`) — like the indie game Megabonk |
| Shading | toon steps + ink outlines (`STYLE`) |

Everything is spec-driven and reusable: a new character = a new spec, not new code ([pipeline](../pipelines/anim-clip-pipeline.md), `tools/README.md`).
