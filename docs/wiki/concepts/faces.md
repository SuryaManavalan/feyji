---
title: Faces
type: concept
summary: Faces read as people through a painted era-MMO look - no ink on the face, light painted into the skin, a soft warm skin ramp, eyes with a lid shadow and a catchlight - and move without face bones (eyes, lids and jaw turned in the vertex shader).
tags: [art, render, pipeline, animation]
code: [tools/charkit/face.py, tools/charkit/people.py, tools/charkit/paint.py, tools/blender/stages/rig.py, tools/blender/stages/bake.py, tools/blender/stages/export.py, src/render/look.js, src/render/FaceView.js, src/content/faces.js]
tests: [tests/assets.mjs, tests/faces.mjs]
related: [../../../reports/Appealing stylized game faces.md]
status: current
confidence: verified
updated: 2026-12-27
---
# Faces

The NPC faces looked dead: wide blocks, small squinting eyes, grey outlines that cut the face out, and skin of one
colour. Research (`reports/Appealing stylized game faces.md`) found that the problem was mostly the rendering and
the default expression, not the triangle budget. The user picked **option A, the painted era-MMO face**. Everything
here is data in the style: `FACE_STYLE`, `FACE_INK` and `INK` in `charkit/people.py`, which the hero and the
islanders use too.

## The look
- **No ink on the face** (`FACE_INK`: head, eyes and brows weight 0). An inverted hull is wider than the eye slits
  and the mouth line, so it closes them, and it outlines beards like stickers. The rest of the body keeps a thin warm
  line (`INK`, `space: 'srgb'`, so the colour you set is the colour you see and tone mapping leaves it alone).
- **No painted value steps on skin** (`tone.skip: head, body`). The runtime lights skin with its own soft ramp, and
  baked bands next to it read as facets.
- **Light painted into the face** (`Paint.face(form=1.0)`): the head's planes lit by a soft key from above and in
  front. The front plane is bright. The sides, under the brow, nose and lip, the eye sockets and the shadow the head
  throws on the neck are darker and warmer. This is the Dota 2 / WoW way: game light is subtle, so the form has to be
  in the colour.
- **Open, at-ease default expression** (`Face`: `squint 0.1`, `brow_furrow 0.2`, `mouth_corners 0.05`,
  `eye_open 1.12`). Characters who should scowl say so in their spec.

## Runtime (render/look.js)
The rig stage tags vertices (`face_tags`), and toonFrom gives tagged characters a face shader:
- `_part`: 1 head, 2/3 left/right eye, 4 body skin. Skin (1, 4) uses `skinGradient()`, a feathered step whose
  shadow is warm red-brown, never grey. Cloth keeps the stepped ramp.
- `_snormal`: the head's normals blended about 45 % toward an ellipsoid round the face (the nose keeps its own), so
  a light ramp draws one clean shadow shape. That is the normal-editing trick from cel-shaded fighting games, much
  weakened: a soft ramp needs less of it, and at 80 % the nose and cheeks vanished.
- Eyes are kept out of the ramp. A terminator across an iris looks broken. Instead they are lit mostly by ambient,
  with the upper lid's shadow across the top and a catchlight fixed toward the camera, so it lives in every view.
- `faceUniforms.uFaceFill`: light added to faces in talks and cutscenes (`FACE.fill`), so they read in the hold.

## Moving without face bones
The skeleton has no eye, lid or jaw bones, and adding them would mean re-rigging every character and every clip.
The vertex shader instead turns tagged vertices in bind space, before skinning, so the Head bone carries the result:
- Eyeballs turn about their centres (`meta.face.eyes`) by `uGaze` (yaw, pitch).
- Upper lids (`_face.x`, `Face.lid_weight`) roll about the eye centre over the eyeball sphere to blink
  (`meta.face.blink`, the angle that shuts this face's aperture). They also follow the eye's pitch.
- The jaw (`_face.y`, `Face.jaw_weight`, only the pieces in `style.jaw`) turns about `meta.face.hinge`. The
  stretched band at the lip line is darkened into the open mouth.

`render/FaceView.js` drives these per character:
- **Blinks:** about 16 a minute, a quarter of a second each, plus one on a big glance.
- **Gaze:** whom you talk to; else someone speaking within 8 m in front; else the player within 5 m; else glances
  about. Saccades are fast, with small darts while the eyes rest on someone.
- **Jaw:** follows the vowel being said (first formant), from `Line.phones`. `Voices` keeps them on the line, and the
  voice worker passes them through.

The dead keep their eyes nearly shut and the jaw a little open.

## Gotchas
- `npm run char -- <name> rig export` runs **only rig**. The stage argument is a single stage, so run `export`
  after it. Otherwise the GLB is unchanged and the test render looks the same.
- glTF custom attributes are written raw. Vectors such as `_snormal` must be converted to y-up (`[x, z, -y]`) by
  hand, as the exporter does for positions.
- The mouth is a carved groove, not a hole. Opening the jaw stretches the groove, and the shader darkens it.
  Moustaches whose tips hang below the lip line must not get jaw weight (`style.jaw` leaves them out), or they drop
  and smear.
- Judge faces in close portraits under game light (`?intro=1` for the crew close-ups). The Blender lab sheet shows
  the full-detail sculpt, and it looks far better than the 1.5k-triangle head in game.
