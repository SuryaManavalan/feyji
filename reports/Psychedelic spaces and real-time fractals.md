# Psychedelic spaces and real-time fractals

Collected 2026-12-27 for the dread. Reports of experiences, not facts about the world.

## What people describe
- **Order of a DMT trip** (QRI, https://qri.org/blog/hyperbolic-geometry-DMT): colours sharpen; surfaces fill with nested symmetrical
  wallpaper patterns; one texture covers everything and becomes geometry; walls of texture ("waiting room"); breakthrough, where space
  itself changes. Space seems negatively curved: more room than fits.
- **Surfaces** (PsychonautWiki, visual effects): textures mirrored over their own surface, strongest at the edge of sight, on grass and
  bark; drifting, breathing, flowing; colours cycling; tracers.
- **Form constants** (Bressloff and Cowan 2002, https://pubmed.ncbi.nlm.nih.gov/11860679/): tunnels, spirals, lattices, cobwebs, explained
  by how the visual cortex maps the eye.
- **Beings** (Lawrence et al. 2022, https://www.nature.com/articles/s41598-022-11999-8, read as an excerpt): reptilian and insect-like
  beings are one category; mythological beings, machine elves among them, 8.4%; jesters 6.5%. Encounters were mostly positive: the dread
  is ours. "Machine elves" is McKenna's phrase and has no fixed look.
- **Pillars of faces:** no source found describing them; ours come from the user's telling.

## How such renders are made
- Offline fractal art and shaders share one method: **ray marching a distance function**. Space is folded (mirrored, turned, scaled) a few
  times and one simple shape is measured at the end; that draws endless copies for the price of one. Kaleidoscopic IFS and Mandelbox:
  https://blog.hvidtfeldts.net/index.php/category/distance-estimation/. Colour from orbit traps: https://iquilezles.org/articles/orbittraps3d.
- Folded distances overshoot, so each step is shortened.
- **Chosen:** the entity as a KIFS with a jointed limb at every fold, marched in a small buffer; the world by folding the finished picture
  on its own surfaces (depth buffer), so every material joins in at one fixed cost.
- **Not chosen:** changing each material (many shaders, instanced scenery, cost everywhere); video or images (don't react, repeat).

## Safety
No more than three flashes in any second, no saturated red (WCAG 2.3.1, Xbox XAG 118,
https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/118). Ours: at most one a second, faded, with a setting.
