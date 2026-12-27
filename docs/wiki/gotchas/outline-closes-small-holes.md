---
title: Ink outline closes small holes
type: gotcha
summary: Eye slits in a mask looked solid dark because the inverted-hull outline is wider than the slit.
tags: [rendering, prop]
code: [src/render/look.js, assets/props/mask_common.py]
related: [../reference/cannibal-gear.md]
status: current
confidence: verified
updated: 2026-12-22
---

**Symptom.** Holes a few millimetres high (eye slits, gaps between teeth) render as flat outline colour. Whatever is behind them is hidden.

**Cause.** `outlineFor` draws the mesh again, pushed out along its normals by `outline.width`. At a hole the walls are pushed into the opening from both sides, so any hole narrower than about twice the width closes. Our masks had a 7 mm line on 10 mm slits.

**Fix.** A thinner line for that prop: `style.outline.width` 0.002 in `mask_common.py`. For one part of a character, use the per-piece weights in `outline.pieces`.
