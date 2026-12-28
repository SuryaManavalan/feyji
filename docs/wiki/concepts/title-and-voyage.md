---
title: Title, sea chart and restarting
type: concept
status: current
summary: The game opens on the ship at sea (its own scene and loop, before the game starts), then a chart of islands, then a voyage that covers the loading; winning or leaving goes back to the chart.
tags: [ui, menu, progress, loading]
code: [src/ui/title/TitleScreen.js, src/ui/title/chart.js, src/render/SeaScene.js, src/content/voyage.js, src/platform/visit.js, src/platform/progress.js, src/ui/Curtain.js, src/ui/EndScreen.js, src/ui/OptionsMenu.js, src/main.js]
tests: [tests/title.mjs]
related: [game-loop.md, cutscenes.md]
updated: 2026-12-27
---

Press any key -> menu -> chart -> voyage -> black while the island loads -> arrival scene. The end screen offers Return to the ship (chart),
Play again and Keep exploring; the pause menu offers Restart and Return to the ship, and asks once more.

- `main.js` awaits `TitleScreen.run()` before it builds the level, so no game system knows about the title. `SeaScene` borrows the renderer (`Renderer.show(scene, camera)`).
- Leaving an island **reloads the page** (nothing in the level can be torn down); `visit.js` leaves a note in sessionStorage saying where to open.
- `first()` decides the screen: `?mode=hunt`, `?hunt=id`, `?mode=sandbox` and automated browsers skip the title; `?mode=title` forces it.
- Progress (cleared, best time) is in localStorage `feyji-progress`. An island opens when the ones before it are cleared.
- A new island: an entry with `hunt` in `ISLANDS` (`content/voyage.js`). Every hunt still loads `world/island.js`; a second level needs a level per island there.

## Gotchas
- Pointer lock needs a fresh click. It is taken at "Set sail" and kept through the loading; after a reload it is lost, so the curtain waits for a click (`begin()`).
- "Press any key" is there because browsers block sound until a key or click.
- `swell()` in `SeaScene.js` repeats the sea shader's formula (`world/atmosphere.js`): change both.
- `body.cine` and `body.title` hide everything not listed: a new overlay that must show over them goes in both lists.

Not built: islands two and three, the harbour, online co-op (the user may start it from a port on a safe island). Names on the chart are (proposed).
