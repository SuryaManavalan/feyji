# Making it better: Blender tools, game feel and the first minutes

Research and measurements, 2026-12-27. "Measured" means measured here; everything else is what the linked page says.

## Blender: our own pipeline stays; an MCP helps with looking and small changes
- There is an official Blender MCP server from Blender Lab, listed as a [Claude connector](https://claude.com/connectors/blender) since April 2026. It needs an add-on in a running Blender. A [directory](https://www.developersdigest.tech/mcp-servers/blender-mcp) says Blender 5.1 or newer; we have 5.1.2. None is set up on this machine. The official pages refused our reader, so its tool list is unchecked.
- It runs generated Python with [no guards on your data](https://www.blender.org/?p=96198): work on a copy of the file, and keep it local.
- Practitioners' advice: small steps with a picture after each, named objects, a written style guide with budgets; [good for blockouts, kits and repeated chores, weak at organic characters](https://www.strayspark.studio/blog/ai-powered-3d-modeling-blender-mcp-server-guide).
- So specs plus headless Blender remain right for anything that must be rebuilt. The part worth copying is the habit: one change, one picture. `./shot` and the review stage do that already.
- Pixel textures: what gives them away is uneven texel size between neighbouring things. [Keep texel density the same](https://blenderkit.com/docs/tutorials/most-common-upload-problems/proper-texel-density) across a model. How Megabonk makes its textures is not documented anywhere we found.
- Measured in Blender 5.1.2: a Decimate vertex group with high weight is reduced MORE; `invert_vertex_group` protects it. (Character meshes: `Clean joint deformation for characters.md`.)

## Feel: hit-stop was the missing piece
- Buffered input, camera kick, shake, flashes, blood and sound were there. Hit-stop was not. In [Smash](https://ssbwiki.com/Hitlag) the attacker and the target freeze for some frames, longer for harder hits; [the rest of the world goes on](https://threadreaderapp.com/scrolly/1385104062157254660).
- Done: 46 ms for a light punch, 60 for a sword cut, up to 90 for a kill. Only the poses wait; they are in step again within 0.1 s of a sword cut (measured), so the rules of the fight do not change.

## The first minutes
- One studio rebuilt its first ten minutes three times (12 players each, several changes at once): [41, 58, then 73 % got to minute ten](https://gamineai.com/blog/we-rebuilt-the-first-10-minutes-of-our-demo-three-times-retention-notes-from-real-playtests). What it credits: teach one thing at a time, keep the goal in sight, a safe fight before the first group, and a very quick way back after dying. More lore, tooltips and effects did not help.
- Portals ask for the first playable moment early and the rest loaded behind it: [CrazyGames](https://docs.crazygames.com/resources/getting-to-the-first-frame/), [Poki](https://poki.com/blog/how-we-made-cannon-clash-load-fast-and-boosted-conversion) (one game: 2.4 MB in all, 81 % of visitors started playing).
- Measured, dev server on this machine: the first island is playable after 9.3 s (62 MB), the king's after 14.8 s (75 MB). Of that about 28 and 40 MB are models, 17 MB are 158 sound files fetched at the start.
- Done: building the ground takes half as long (king 2.0 -> 1.0 s), with the same ground.
- Long freezes (up to 0.55 s) seen while other jobs ran on the machine did not come back on a quiet one: the worst single system then took 33 ms.

## Worth doing next, best first
1. Sounds: fetch the few needed at once, the rest during play, and as a smaller format. Saves up to 17 MB before the first step.
2. Compress model geometry and textures for a published build (Poki's example shrank its models about ten times).
3. Let one or two people who have never seen it play the first ten minutes while recorded, and note where they stop or ask.
4. Compile shaders while the models load: the first frame waits about 1.7 s for them (measured, king).
