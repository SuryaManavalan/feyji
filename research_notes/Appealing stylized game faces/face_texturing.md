# Face texturing for stylized-realistic and low-res/pixel-textured real-time characters

Scope: making faces look human and appealing in hand-painted styles (WoW, Dota 2, GW2, SWTOR, Sea of Thieves), in painterly or Arcane-style work, and in deliberately low-res, pixel-textured 3D (PS1/N64-likes, Megabonk-era indies). It ends with recipes for painting procedurally in Python from SDF regions and baking in Blender.
Research date: 2026-12-27. About 25 tool calls. Several primary sources could not be read (see Gaps), so some sections lean on community or forum sources, and the notes say so where they do.

## 1. Skin colour zones: what they are and how strong to make them

### Takeaway
The three-band model is well documented in painting: a golden or whitish forehead, a red band from the brows to the bottom of the nose (cheeks, nose, ears), and a bluish, greenish or grey zone from the nose to the chin. Its own originator says that in life the bands are "extremely subtle, almost imperceptible" and stronger in men. Game texture artists add small accents: blue or purple at the eye, nose and lip corners, darker red eye circles and green near bone. In stylized work, push the hue shifts enough to read at game distance, but keep them as gentle, low-contrast hue changes, not visible patches.

### Cited Findings
- James Gurney's three zones for light-skinned faces: "The forehead is a whitish or golden color." "From the forehead to the bottom of the nose is reddish." "The zone from the nose to the chin tends toward a bluish, greenish, or grayish color." — [Gurney Journey: Color Zones of the Face (2008)](http://gurneyjourney.blogspot.com/2008/05/color-zones-of-face.html)
- On strength, Gurney writes "In real life, these zones can be extremely subtle, almost imperceptible," and "They are more pronounced in men." — [Gurney Journey (2008)](http://gurneyjourney.blogspot.com/2008/05/color-zones-of-face.html)
- Women and children have no beard shadow, but the area around the lips can look slightly greenish, and "many artists play this up to bring out the complementary lip color" (his example is a Sargent child portrait). He also recommends glazing as a good way to get the zones. — [Gurney Journey (2008)](http://gurneyjourney.blogspot.com/2008/05/color-zones-of-face.html)
- Why the zones exist: the red band has more capillaries carrying oxygenated blood near the surface. The chin's blue comes from stubble, "especially on a man with a black beard." Around the lips, more veins carry blue deoxygenated blood. (This is a search summary of Gurney's writing; I read the 2008 post itself but not the passage on causes.) — [Gurney Journey (2008)](http://gurneyjourney.blogspot.com/2008/05/color-zones-of-face.html)
- Gurney's later post: skin is "often redder in the cheeks and nose, darker around the eyes, lighter and yellower on the forehead," and the neck or chin runs bluer or greener. "Most skin tones are on the 'warm' or orange side of the spectrum," but "we're speaking of a relative thing here." He closes with "be skeptical of fixed rules… always compare, compare." Cool greens in the halftones "may or may not look convincing, depending on how it is handled." — [Gurney Journey: Relative color temperature on skin tones (2017)](https://gurneyjourney.blogspot.com/2017/07/relative-color-temperature-on-skin-tones.html)
- A secondary summary: "warm colors (the top) to cool colors at the base of the jaw and chin." — [3dreference: Human Face Color Zones](https://3dreference.notion.site/Human-Face-Color-Zones-fdf70717d6974ca6a08660cce9fa1294) (seen only as a search snippet; the page did not render)
- A game-texturing version of the zones, from Chun Chun Yang (Senior Texture Artist) in an 80.lv tutorial:
  - Base: a neutral skin tone on a colour-only fill.
  - Reddish: "center of the face and areas with blood flow underneath."
  - Yellowish: "upper face and areas close to bone with less blood flow."
  - Blueish or purplish: corners of the eyes, nose and lips.
  - Darker reddish: eye circles and the corner of the nose.
  - Greenish: small areas very close to bone.
  - Each zone is painted with a dirt brush on a black mask at "low opacity and low flow," then broken up with a BnW Spots procedural map multiplied over the mask for a "spotty look."
  — [80.lv: Skin Texturing for Real-Time Characters](https://80.lv/articles/001agt-tutorial-skin-texturing-for-real-time-characters)
- Pixel and low-res work: hue-shifted ramps send shadows toward blue or purple and highlights toward yellow. For skin, "because skin is orange in hue, it shifts naturally through red to purple in the shadows." A shift of 15 to 25° per ramp reads as natural; 30° or more reads as stylized and colourful. — community sources in the search results: [Pixeljoint forum thread](https://pixeljoint.com/forum/forum_posts.asp?TID=15138), [Ziva hue-shifted ramp generator](https://ziva.sh/tools/pixel-art-palette-generator)

### Inferences
- Treat the zones as hue shifts at roughly constant value: about +5 to 10° toward yellow on the forehead, toward red in the mid band, toward green-grey or blue below the nose. Keep the value change small so the zones don't fight the painted light. These numbers are my estimate from Gurney's "subtle" plus the 15–25° pixel-ramp guidance. They are not a published spec.
- Male characters: a stronger cool or blue-grey jaw doubles as stubble shadow. Female characters and children: skip the blue jaw and add only a faint green or neutral tint around the mouth, which makes the lips pop by complement (Gurney).
- Stylized hand-painted games appear to push the red band (nose tip, cheeks, ears) further than realism does, because it signals warmth and life at a distance. The Polycount critiques in section 5 put the ceiling at "intense pink."

### Gaps
- I found no published numbers (hue degrees or saturation percentages) for zone strength in WoW, Dota 2, GW2, SWTOR or Sea of Thieves. Rare published no skin-texturing breakdown that I could find, only [art blasts](https://magazine.artstation.com/2018/04/rare-sea-thieves-art-blast/) and [The Art of Sea of Thieves](https://seaofthieves.com/news/presenting-the-art-of-sea-of-thieves).
- James Gurney's book *Color and Light* covers this at more length, but only pirated Scribd copies came up in search, so I did not use it.
- No Proko source turned up within my search budget.

## 2. Light, occlusion and form painted or baked into the diffuse

### Takeaway
In hand-painted and painterly styles, much of the form lives in the albedo:
- a top-down light gradient
- shadow under the brow and upper eyelid
- shadow under the nose and in the nostrils
- darkened eye sockets
- a few key highlights (nose bridge, tear duct, cheekbone)

Valve says this outright for Dota 2: in-game lighting is subtle, so light is baked or painted into the colour texture. Sources warn against painting shadow colours into lit areas. Eyes should sit darker than artists expect.

### Cited Findings
- Valve's Dota 2 "Color Texture Light Baking" guide explains that Dota 2's in-game lighting is quite subtle, so the sculptural detail in normal maps gets lost, and "we offset this by baking — or painting — the light into the color texture." This is from a search-result summary; the page body did not render for me. — [Steam Support: Dota 2 Workshop – Character Art Guide / Color Texture Light Baking](https://help.steampowered.com/faqs/view/0688-7692-4D5A-1935); [Dota 2 Character Texture Guide (PDF stub linking to it)](https://media.steampowered.com/apps/dota2/workshop/Dota2CharacterTextureGuide.pdf)
- Coverage of Valve's 18-page 2012 Dota 2 character art guide, which has before-and-after examples. A Scribd copy reportedly notes "increased value contrast within elements of the face" (unverified). — [CG Channel (2012)](https://www.cgchannel.com/2012/06/valve-releases-useful-character-design-guide), [Game Developer](https://gamedeveloper.com/design/take-a-gander-at-how-valve-designs-the-look-and-feel-of-i-dota-2-i-heroes), [BlenderNation](https://www.blendernation.com/2013/01/22/non-blender-dota-2-art-guide/)
- WoW-style workflows bake a world-space normal map and use its green channel as the top-down light base. "The green channel is usually the top-down light source for most hand-painted textures." — [80.lv: Creating a WoW Looking Character](https://80.lv/articles/creating-a-wow-looking-character) (per search summary), [80.lv: Crafting a WoW diorama](https://80.lv/articles/002mrs-crafting-a-wow-diorama-textures-painting-lighting)
- Jessica Murphy, in the same WoW-look article, dropped bakes for most areas because "this baking process lacked too much precision when trying to match the color ranges in the concept." She hand-painted with a "Textured Soft Round" brush for skin ("blends very nicely but still has a tight, crispness"), building paint up softly with pen pressure controlling opacity. — [80.lv: Creating a WoW Looking Character](https://80.lv/articles/creating-a-wow-looking-character)
- Arcane and Fortiche: hand-painted textures and hand-placed light and shadow, with little procedural shading. Some shadows are baked into the albedo and key highlights are painted by hand. One artist notes the highlight under the tear duct is "almost always present." Artists also add strokes in colours close to the base to break up perfection. (Search summary of fan and recreation breakdowns, not official Fortiche documentation.) — [RedShark News on Fortiche's pipeline](https://redsharknews.com/why-netflixs-arcane-looks-so-good-how-fortiche-ramped-up-the-animation-pipeline), [80.lv: Ekko recreation](https://80.lv/articles/3d-artist-recreates-arcane-s-ekko-with-substance-3d-blender), [80.lv: A Closer Look at Texturing in Arcane](https://80.lv/articles/a-closer-look-at-texturing-in-arcane) (gallery of the show's texture artists, no technique notes)
- An Arcane-style Vi recreation by Alexandre Mougenot:
  - He uses a second face colour as a "light blocker" that defines "what will be in shadow and what will be in light," and warns to "avoid painting colours that are in shadow directly into the light."
  - He paints "a shadow on the upper part, under the eyelid" to avoid a flat eye and "maintain consistency of light across the entire face."
  - Roughness is set to 0.85 for a matte, 2D look. Light, subsurface scattering and reflection effects are painted by hand.
  — [80.lv: Creating Arcane's Vi (2026)](https://80.lv/articles/creating-arcane-s-vi-based-on-2d-concept-with-zbrush-maya-substance-3d-marmoset)
- Roblox's face texturing guide paints a "neutral dark shade" for shadows into the nostrils, wrinkles, ears and chin, with a 5 px brush at strength 0.3 and mirrored. It says to check the texture over several skin tones, since its skin colour is a tint. — [Roblox Creator Docs: Texturing the face](https://create.roblox.com/docs/art/characters/creating/texturing-face)
- From a hand-painted face tutorial: use highlights (and veins) to push round muscle forms "without overwhelming the style." — [Instructables: Hand Painted Game Texture Character Skin](https://www.instructables.com/Hand-Painted-Game-Texture-Character-Skin) (per search summary)
- Polycount critique: "Eyes aren't exactly in the most light-receiving area of the face, so they're generally darker than you think." Also "there's a lack of eye depth," and "eyes could be lower and deeper in the face." — [Polycount critique threads](https://polycount.com/discussion/comment/1209989), [Polycount](https://polycount.com/discussion/comment/1851241)

### Inferences
Painted-in form for a stylized-realistic face, in rough order of importance:
1. A top-down gradient: forehead and nose bridge lightest, under the jaw darkest.
2. The eye socket and upper lid band: a soft darker, slightly warmer-red or purple wash, so the eyes read as set in.
3. Under-brow shadow.
4. Under-nose and nostril shadow, plus a small shadow under the lower lip and in the mouth corners.
5. A faint nasolabial crease on adults, and a soft shadow under the cheekbone.
6. Small highlights on the nose bridge and tip, the cheekbone tops, the upper lip edge, the chin ball, and the tear duct.

Occlusion colour should be a darker, more saturated warm red or brown, not grey or black (see section 5). Painted light must agree with the game's key light direction. Top-down is the common convention.

### Gaps
- I could not read the full text of Valve's light-baking guide (the help site renders empty to scrapers), so I have no exact AO strength or percentage guidance from Valve.

## 3. Lips, brows and lashes

### Takeaway
At game distance, brows, lashes and lips are almost always painted on the face texture in hand-painted and low-poly styles. Lashes are often a flat dark mass, or an alpha card in higher-fidelity work. Avoid the makeup look: lips with form (darker upper lip, light on the lower lip, soft edges), little colour separation from the skin, no hard eyeliner all the way round the eye, and restrained blush.

### Cited Findings
- Chun Chun Yang's real-time skin tutorial: eyelashes are a "flat black fill layer." The lip corners get blue or purple, plus extra scattering. — [80.lv: Skin Texturing for Real-Time Characters](https://80.lv/articles/001agt-tutorial-skin-texturing-for-real-time-characters)
- Polycount critiques of makeup-looking faces:
  - "the make-up around the eyes is too dark and heavy."
  - Eyeliner shouldn't go "the whole way around the eye, but instead just the outer edges."
  - Makeup "seems a bit too painted on."
  - "The pink on the cheeks is waaay to intense."
  - "the lips are awfully flat"; "The lips aren't a straight line, their thickness and forms need to be accounted for."
  — [Polycount](https://polycount.com/discussion/comment/1209989), [Polycount](https://polycount.com/discussion/comment/1209713), [Polycount](https://polycount.com/discussion/comment/1232730)
- Gurney: green around the lips is often played up "to bring out the complementary lip color." This makes the lips read by contrast without pushing their saturation. — [Gurney Journey (2008)](http://gurneyjourney.blogspot.com/2008/05/color-zones-of-face.html)
- Mougenot's painted-eye stack (Vi recreation), in order:
  1. Black iris outline.
  2. Desaturated dark iris colour.
  3. A lighter area where light hits the iris.
  4. Near-black pupil.
  5. White dots for the cornea highlight.
  6. A shadow under the upper lid.
  — [80.lv: Creating Arcane's Vi](https://80.lv/articles/creating-arcane-s-vi-based-on-2d-concept-with-zbrush-maya-substance-3d-marmoset)

### Inferences
- Brows: paint them as a soft-edged shape with directional strokes or texels, a bit darker than the hair base and less saturated. The inner end is softer and lighter, and the arch is the darkest part. Hard outlines read as tattoo or makeup.
- Lips: keep them a few hue degrees redder or more purple and slightly darker than the skin. The upper lip is darker (it faces down), the lower lip gets a light top band and a shadow underneath. Soften the outer lip edge; only the mouth line itself should be crisp and dark. On male characters, keep lip saturation close to the skin.
- Lashes: paint the upper lash line as the darkest accent on the eye, thicker at the outer corner. Put no dark line on the lower lid, or a very faint one.

### Gaps
- I found no first-party statement from Blizzard, ArenaNet, BioWare or Rare on painted vs modeled brows and lashes for their characters.

## 4. Texel density on the face; faces with very few pixels

### Takeaway
Common practice gives the face about 1.5–2× the body's texel density when faces are seen close up, using even density across the face with stretching hidden at the back of the head and under the hair. For far-off characters, even density is fine. Retro and low-res pipelines use 64–256 px textures. With so few pixels the face comes down to a handful of key pixels (dark eye marks, a brow line, a mouth mark, a nose shadow) drawn from a small hue-shifted ramp (about 4–5 skin shades). Noise becomes stray pixels, so avoid it. On flat low-poly faces, bend the face geometry so that painted eyes don't vanish in profile.

### Cited Findings
- Polycount discussion of realtime head UVs:
  - Give the face more space than the top or back of the head, keep the face part even, and let the outer UVs stretch where hair or hats cover them.
  - One poster planned 1.5× or 2× face density versus the body.
  - With close-ups the face can use more space; for distant characters, keep pixel density even.
  - Mipmap caveat: a texel density far above the on-screen pixel density just selects a lower mip.
  - You can also give the head its own texture.
  — [Polycount: realtime head UV most texel density](https://polycount.com/discussion/214016/realtime-head-uv-most-texel-density), [Polycount: resolution on low poly models](https://polycount.com/discussion/238306/how-do-people-get-so-much-resolution-in-their-textures-on-low-poly-models)
- Roblox paints faces at 2048–4096 and ships at 1024×1024, noting that downscaled painting "will look softer and blended with the surface." — [Roblox Creator Docs](https://create.roblox.com/docs/art/characters/creating/texturing-face)
- Retro constraints: the 256fes challenge allows 256 polygons and a single 256×256 texture. — [80.lv: 222-triangle character](https://80.lv/articles/how-to-create-low-poly-3d-character-with-just-222-triangles). Indie developers report 64×64 or 128×128 textures for a consistent retro look — [itch.io post](https://itch.io/post/14797949) — and "no bigger than 256x256, usually around 128x128" ([itch.io post, per search summary](https://itch.io/post/14703714)).
- PS1-era faces: eyes were "usually textured on to the face." Bend the face geometry, pulling the front edges back, so painted eyes stay visible from the side. — [Game Developer: The Science of Eyeballs in Y2K](https://gamedeveloper.com/design/the-science-of-eyeballs-in-y2k)
- N64-style CC0 eye atlas built on 32×32 px tiles, with blink states. The author calls the low definition deliberate. — [OpenGameArt: N64 eyes](https://opengameart.org/content/n64-eyes-1png)
- At low resolution, eyes lose clarity; a suggested fix is plain dark dots instead of eyeballs, which also animate easily. Strong contrast keeps shapes readable. — [gamedev.net voxel character feedback](https://gamedev.net/forums/topic/715354-i-could-need-some-feedback-on-a-voxel-character/5460790/); eyes "effectively invisible" on a 200×200 canvas — [Polycount](https://polycount.com/discussion/203538/3d-model-technical-feasibility-question)
- In 3D-to-pixel pipelines, shrunken texture detail becomes stray single pixels that read as noise. One pipeline maps each texel to a colour-ramp ID. — [Meshy: pixel art game with three.js](https://www.meshy.ai/tutorials/make-a-pixel-art-game-with-threejs). A crisp silhouette matters most at low resolution — [Elliot Bentine: Pixelizing 3D objects](https://medium.com/@elliotbentine/pixelizing-3d-objects-b55ec33328f1). For screen-space shimmer and "creep," use integer scale ratios — [ProPixelizer artefacts](https://propixelizer.github.io/docs/tips_and_tricks/artefacts)
- Pixel portrait convention: "99% of portraits also use 5 skin shades"; hue-shift the ramp so it doesn't look dull. — [Pixeljoint forum](https://pixeljoint.com/forum/forum_posts.asp?TID=15138), [Pixeljoint](https://pixeljoint.com/forum/printer_friendly_posts.asp?TID=4519). Slynyrd's Pixelblog 29 (Anime Faces and Hair) is the commonly cited tutorial for face shading, outline and eye colours (seen only through a community post) — [Aseprite community](https://community.aseprite.org/t/anime-face-based-off-slyndyrd/19607)

### Inferences
My arithmetic and recommendations follow. No source states these numbers.

Face width in texels, with the face taking about 1/8 to 1/16 of the atlas width:

| Atlas size | Face width | What survives |
|---|---|---|
| 128 | about 12–24 px | Each eye is 2–3 px wide and 1–2 px tall. Only key pixels work: a dark upper-lid/pupil mark, one brow row, a 1–2 px nose shadow, a 3–4 px mouth line. |
| 256 | about 24–48 px | Eyes of 4–6 px allow a white, an iris and a lid line. Painted socket and under-nose shadow are possible as single ramp steps. |
| 512 | about 50–100 px | Hand-painted gradients, zones and lip form become possible. This is WoW-classic-like territory. |

- Pixel textures need nearest filtering. Bake or paint at the target resolution, not downsampled, or the key pixels blur.
- Quantize to a fixed ramp so that colour zones become one-step ramp changes, not dithered noise.
- Put a 1-texel highlight in the eye (catchlight) only if the eye is at least about 4 px wide. Otherwise use a dark eye mark plus a lighter cheek directly beneath it for contrast.
- Megabonk: I found no breakdown of its texture resolution or face approach. A Game Dev Report piece only describes recent hits in general as low-poly with soft colours, not specifically pixel art — [Game Dev Report](https://gamedevreport.beehiiv.com/p/can-you-make-megabonk-8mil-or-do-players-like-pixel-art). Treat anything said about Megabonk's specific techniques as unverified.

### Gaps
- I found no source giving the actual face texel allocation in WoW, Dota 2, GW2 or SWTOR atlases.
- I found no artist breakdown of Megabonk's character textures.

## 5. Common mistakes: dead, dirty or plastic faces, and procedural recipes

### Takeaway
The failure modes are:
- uniform skin hue (plastic or doll-like)
- a flat or too-light eye area (dead eyes)
- grey or black occlusion and shadow (dirty or ashen skin)
- high-frequency noise, which reads as dirt and becomes stray pixels at low resolution
- oversaturated pink cheeks and lips plus hard eyeliner (a makeup look)
- painted light that contradicts the in-game light

The recipe that follows from the sources: a warm, slightly desaturated base; soft low-opacity colour-zone masks; warm saturated shadow colours; a dark, deep eye socket with a lid shadow; a few hand-placed highlights; restrained, low-frequency breakup.

### Cited Findings
- Real skin isn't flawless and "smooth looking like a doll's"; that tutorial uses two noise maps for pores. — [Instructables](https://www.instructables.com/Hand-Painted-Game-Texture-Character-Skin) (per search summary). Chun Chun Yang breaks up the zone masks with a procedural spots map at low opacity — [80.lv](https://80.lv/articles/001agt-tutorial-skin-texturing-for-real-time-characters)
- "Avoid painting colours that are in shadow directly into the light." — [80.lv: Vi (Mougenot)](https://80.lv/articles/creating-arcane-s-vi-based-on-2d-concept-with-zbrush-maya-substance-3d-marmoset)
- Over-intense pink cheeks; heavy, dark eye makeup; flat lips. — [Polycount](https://polycount.com/discussion/comment/1209989), [Polycount](https://polycount.com/discussion/comment/1209713)
- Eyes darker and deeper than expected; lack of eye depth. — [Polycount](https://polycount.com/discussion/comment/1851241)
- Low-res: shrunken detail turns into noisy stray pixels. — [Meshy](https://www.meshy.ai/tutorials/make-a-pixel-art-game-with-threejs)
- "A badly proportioned model will ruin even a good texture job." — [Polycount (per search summary)](https://polycount.com/discussion/comment/2240197)
- Check the texture across several skin tones. — [Roblox Creator Docs](https://create.roblox.com/docs/art/characters/creating/texturing-face)
- Hue-shifted ramps keep shading from looking dull; shadows on skin go toward red and purple. — [Pixeljoint](https://pixeljoint.com/forum/forum_posts.asp?TID=15138)

### Inferences: a procedural recipe for Python SDF painting with a Blender bake
These are my synthesis of the sources above, not a published method.

1. **Base.** Use one warm skin colour per character, in a perceptual space such as OKLCH or HSL. For a mid tone, roughly hue 25–40°, moderate chroma, never neutral grey. Derive everything below as relative shifts so a single parameter re-skins the character (the parameterized-function rule in AGENTS.md).

2. **Zone masks** from SDF regions in face UV or head-local space. Each is a soft field (smoothstep over a wide falloff), at low strength:
   - Forehead: hue +6° toward yellow, lightness +3%.
   - Mid band (cheeks, nose, ears): hue −5° toward red, chroma +10–20%. Peak on the nose tip, ear rims and cheek apples.
   - Lower zone (upper lip, chin, jaw): toward grey-green or blue. Chroma −15% and a slight blue shift; stronger on bearded or male specs, near zero on female and child specs, with a faint green ring around the mouth.
   - Accents: purple-blue at the inner eye corners, nose wings and lip corners; darker red eye circles.

   Blend each zone with an opacity of about 0.1–0.3 so no visible border remains.

3. **Painted light and occlusion** as a separate multiply or lighten pass:
   - A top-down gradient from the baked world-normal green channel (Blender: bake the normal in world space, take G).
   - A baked AO pass, remapped so its darkest value is about 60–75% (not 0) and tinted toward a darker, more saturated red-brown before multiplying.
   - Extra hand-placed SDF darks: eye socket ellipse, upper-lid band, under-brow, nostrils and under-nose, lower-lip shadow, mouth corners, a faint nasolabial line on adults.
   - Lights: thin highlights on the nose bridge and tip, cheekbone tops, chin, the upper lip ridge, and a tear-duct dot.

4. **Features.** Lips: a hue shift toward red or purple, a darker upper lip, a light band on the lower lip, a soft outer edge (SDF falloff of a few texels) and a crisp dark mouth line. Brows: a soft SDF stroke shape, darkest at the arch, soft and light at the inner end. Upper lash line: the darkest value on the face, thicker at the outer corner, nothing or almost nothing on the lower lid. Eyes: Mougenot's stack (iris outline, desaturated iris, lit side, near-black pupil, one white catchlight) plus a lid shadow across the top of the eyeball texture.

5. **Breakup.** Low-frequency, low-amplitude value and hue noise (Worley or spots) at no more than 3–5% lightness variation, under the zones. Skip it entirely at 128–256 px pixel styles.

6. **Pixel and low-res mode.**
   - Paint or bake at the target size, with nearest filtering.
   - Quantize every texel to a 4–6 step skin ramp with hue shift: shadows toward red and purple, lights toward yellow, about 15–25° across the ramp.
   - Zones become one-step ramp offsets.
   - Then stamp key-pixel features after quantization so they never get averaged: a 2–3 px dark eye mark, a brow row, a nose-shadow pixel or two, a mouth line.
   - Reject isolated single pixels that differ from both neighbours, except deliberate key pixels.
   - Bend the face geometry back at the sides so painted eyes survive in three-quarter and profile views.

7. **Checks.**
   - View under flat light: the face should read with no scene lighting.
   - Squint or downscale: the eyes, brow and mouth should still read.
   - Check against two or three skin tones.
   - Verify that no shadow colour falls on the lit side and that no AO pixel goes grey.

### Gaps
- I found no source for "grey skin" as a named mistake. The advice above against grey AO and grey shadows is my inference from the hue-shifted ramp guidance and Chun Chun Yang's colour-zone approach.
- The Polycount and Pixeljoint material is forum opinion, not studio guidance.
- These primary texts were inaccessible and are worth reading by hand:
  - [Valve's light-baking and texture guides](https://help.steampowered.com/faqs/view/0688-7692-4D5A-1935)
  - [Zuzana Bubenová's WoW-style hand-painted thesis (403)](https://www.theseus.fi/bitstream/handle/10024/107534/Thesis_ZuzanaBubenova.pdf?sequence=1)
  - [Innkeep "Eight Ways to Improve Your Pixel Art Characters" (403)](https://www.moddb.com/games/innkeep/tutorials/eight-ways-to-improve-your-pixel-art-characters)
- For Guild Wars 2 and Star Wars: The Old Republic, I found no face-texturing breakdowns within budget.
