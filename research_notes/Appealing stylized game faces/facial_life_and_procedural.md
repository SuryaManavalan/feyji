# Runtime facial life and procedural/parametric face generation for stylized game NPCs

Context: Feyji faces are an SDF sculpt in Python, meshed and baked in Blender, rendered in Three.js with skeletal
animation and a few shape keys. They currently read as lifeless and not human. Budget: real-time browser.

Method note: about 25 searches and fetches. Several primary sources (the Valve wiki pages, the "Eyes Alive" PDF,
the Normoyle 2013 PDF) returned 403, 301 or binary content, so some facts below come from search-result extracts of
those pages, not a full read. Those are marked "(extract)". Anything not traced to a source is in Inferences or Gaps.

## Q1. Runtime life on a budget: which cues give the most life per cost?

### Takeaway
The cheapest, highest-value cues are in the upper face and eyes: **blinks with sensible timing, eye darts (saccades)
driven by a statistical model, eyes and head looking at the conversation partner some of the time, and brow
motion**. Lip sync mainly makes speech credible; emotion lives in the eyes, lids and brows. Animators recommend
working in this order: sync, head tilt, eyes, eyelids, brows, polish. A layered setup (mood "face idle" + lip/jaw on
top + additive gestures timed to dialogue) is how at least one MMO structured conversations.

### Cited Findings
**What matters most (animator guidance)**
- Jason Osipa's *Stop Staring* recommends this order for facial animation: lip sync first, then head tilt, eyes,
  eyelids, brows, then polish — [O'Reilly TOC, Stop Staring](https://www.oreilly.com/library/view/stop-staring-facial/9780471789208/) (extract)
- Osipa: lip sync gives credibility, but the top half of the face carries most of the emotion. Animators tend to
  over-work the brows when the eyes and eyelids deserve more attention — [Stop Staring ch. 2](https://www.oreilly.com/library/view/stop-staring-facial/9780471789208/ch02.html) (extract)
- Osipa: mouth work is mainly functional (selling that the character speaks). For eyes and brows, emotion comes
  before function. The brows have two main movements: up/down and squeeze — [Stop Staring ch. 7, "Building Emotion: The Basics of the Eyes"](https://www.oreilly.com/library/view/stop-staring-facial/9780471789208/ch07.html) (extract)
- More head animation (tilts) adds expressiveness; the book has a section on "landmarking" head tilt — [Stop Staring TOC](https://www.oreilly.com/library/view/stop-staring-facial/9780471789208/) (extract)

**Blinks: numbers to drive a procedural blinker**
- Adults blink about 15–20 times a minute at rest, with a mean blink duration of 300–400 ms (review citing
  VanderWerf et al. 2003) — [PMC6291193](https://pmc.ncbi.nlm.nih.gov/articles/PMC6291193/) (extract)
- The rate rises to about 26/min in conversation and falls to about 4–5/min while reading (secondary citation;
  treat as approximate) — [PMC8500445](https://pmc.ncbi.nlm.nih.gov/articles/PMC8500445) (extract)
- An animation patent for real-time speaking characters uses 20 blinks/min and a 250 ms average blink. It notes
  that people tend to blink on vowel utterances in conversation — [US 7663628](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/7663628) (extract)
- Conversational blinks cluster in "feedback slots" around the ends of speaking units — [Hömke, Holler & Levinson 2018, PLoS ONE](https://pure.mpg.de/pubman/item/item_3008949_7/component/file_3014649/Hoemke_Holler_Levinson_2018_Eye%20blinks.pdf) (extract)
- In VR, listener-avatar blinks classed as short (208 ms) or long (607 ms; threshold 410 ms) changed speakers'
  behaviour. Answers were about 3 s shorter when the avatar gave a nod plus a long blink. Blink length is a social
  signal, not just maintenance — [Hömke et al. 2018](https://pure.mpg.de/pubman/item/item_3008949_7/component/file_3014649/Hoemke_Holler_Levinson_2018_Eye%20blinks.pdf); [MPI press release](https://www.mpi.nl/node/51648) (extract)

**Saccades / eye darts**
- "Eyes Alive" (Lee, Badler & Badler, SIGGRAPH 2002) is the canonical procedural saccade model. It is built from
  eye-tracking data and models saccade magnitude, direction, duration, velocity and inter-saccade interval, with
  separate statistics for **talking** and **listening** — [SIGGRAPH history entry](https://history.siggraph.org/?p=118454); [paper PDF (moved)](https://www.cis.upenn.edu/~badler/papers/EyesAlive.pdf) (extract)
- USC's SmartBody character engine ships a saccade behaviour with talk / listen / think modes, using the Eyes Alive
  data model to randomise eye movements — [SmartBody docs](https://smartbody.ict.usc.edu/HTML/documentation/SB/Eye-Saccade_8552851.html) (extract; page now 404)

**Look-at / gaze toward the player**
- Normoyle et al. (Motion in Games 2013) found that a simple probabilistic gaze model can convey how much an NPC
  trusts the player. The model only varies how much of the time the NPC looks at the player versus a peripheral
  target. Small changes in eye-contact frequency changed perceived trustworthiness — [Normoyle et al. 2013 (core.ac.uk)](https://core.ac.uk/download/76389199.pdf) (extract)
- Pejsa & Mutlu (Eurographics 2013) give a parametric eye-head(-torso) gaze-shift model for virtual characters —
  [EG13 Pejsa PDF](https://pages.cs.wisc.edu/~bilge/pubs/2013/EG13-Pejsa.pdf) (fetched but could not extract the numbers; see Gaps)
- Players notice and complain about NPCs with dead eyes. One example is PC Gamer on Mount & Blade II: Bannerlord —
  [PC Gamer](https://www.pcgamer.com/uk/i-cant-stop-staring-into-the-dead-eyes-of-bannerlords-npcs). ESO's dialogue
  faces were likened to "a visit to Madame Tussaud's wax museum" — [mein-mmo](https://mein-mmo.de/en/the-elder-scrolls-online-learns-from-skyrim-npc-faces-and-justice-system,13890)

**Expression system: blend shapes (flexes) vs bones; layering**
- Valve's Source engine: Half-Life 2 characters' faces are built on FACS (Facial Action Coding System) flexes (vertex
  morphs). Individual flexes move vertices only in straight lines, and a mesh can have at most 10,000 flexed
  vertices — [VDC: Flex animation](https://developer.valvesoftware.com/wiki/Flex_animation) (extract)
- Valve's stock humanoid faces use 35 standard shape keys — [VDC: Creating Flex VTA files with 3ds Max](https://developer.valvesoftware.com/wiki/Creating_Flex_VTA_files_with_3D_Studio_Max) (extract)
- Flex *controllers* (user-facing sliders) drive the raw flexes through expression rules, so one controller can
  drive several shapes — [VDC: Flex controller](https://developer.valvesoftware.com/wiki/Flex_controller) (title and extract only)
- Later Source DMX "hardware morph" setups add corrective shapes and wrinkle maps — [VDC: HWM Reference](https://developer.valvesoftware.com/wiki/SFM/HWM_Reference) (extract)
- TF2's 2007 facial update moved Source facial animation onto the GPU — [Valve news 2007](https://store.steampowered.com/news/1039) (extract)
- Expressions in Faceposer/choreography are keyed as flex-controller curves over time on events — [VDC: Choreography – Facial expressions](https://developer.valvesoftware.com/wiki/Choreography_creation/Creating_Events/Facial_expressions); [VDC: Facial Expressions Primer](https://developer.valvesoftware.com/wiki/Facial_Expressions_Primer) (fetch blocked, 403)
- Guild Wars 2 (ArenaNet dev blog, 2011): animators author a mood/emotion "face idle", layer lip sync on it, and drop
  additive facial gestures at the right points in the dialogue — [Kill Ten Rats summary](https://www.killtenrats.com/2011/11/17/gw2-valley-of-movement-and-microexpressions) (extract; page timed out). Engadget's coverage of the same blog stresses that GW2 characters were *not* designed for close-ups, that "there is no easy way to integrate facial animation", and that the team pushed characters back against painted backgrounds instead — [Engadget 2011](https://www.engadget.com/2011-11-22-guild-wars-2-devblog-highlights-cinematic-conversations.html)
- Hogwarts Legacy split the work: audio-driven tools (Speech Graphics) produced lip sync, and the upper face came
  from performance capture — [80.lv: Speech Graphics deep dive](https://80.lv/articles/a-deep-dive-into-speech-graphics-facial-animation-solutions) (extract)

### Inferences
- Rough ranking of life per cost for Feyji, from the sources above (my synthesis, not a measured result):
  1. **Blink** (one shape key or two lid bones): Poisson-ish intervals averaging about 3–4 s at idle and about 2–2.5 s
     in conversation. Use 150–250 ms for a normal blink and add occasional long or double blinks. Place a blink at
     the end of each spoken line and at gaze shifts.
  2. **Saccades**: small eye darts (a few degrees) every 0.5–2 s while looking at a face, with talking/listening
     modes à la Eyes Alive. This is close to free (two eye bones, no mesh cost) and removes the "staring" look.
  3. **Look-at with eye-head split**: eyes lead and the head follows partway, with a clamped yaw/pitch. Speakers look
     away more, listeners look at the speaker more. Vary the eye-contact share per NPC personality (Normoyle).
  4. **Brows on stressed syllables/phrase starts** plus slight head nods or tilts while talking.
  5. **Jaw open driven by audio amplitude** (or a few visemes) for speech credibility. The Feyji crew already use
     mocap talking clips; the face can layer on top.
  6. **Breathing / idle micro-motion** (small chest/neck/head sway) is cheap, but it reads mostly in body shots.
  7. **Expression presets** (smile, worry, anger) as a mood layer that persists across a line.
- The eyelids should follow the eyes vertically (upper lid tracks pupil pitch). Without this, eye darts look
  mechanical. This is standard practice but I did not find a citable source in this pass.
- A 35-shape FACS set (Valve) is the upper bound of "modest". For a browser with a handful of shape keys, a minimal
  set could be: blink L/R, brow up L/R, brow squeeze, smile/corner-up L/R, frown/corner-down, jaw open (bone), and
  2–3 visemes (O/U pucker, E/wide, M/B/P closed). Eyes and jaw are better as bones (cheap, rotational); shape-changing
  regions (lids, brows, mouth corners) are better as morphs or a few bones.

### Gaps
- I could not extract Eyes Alive's numeric distributions (saccade magnitude/interval per mode, duration-vs-amplitude
  formula); the PDF moved to normbadler.com and was not fetched.
- I could not extract Pejsa & Mutlu's eye/head contribution numbers (PDF text extraction failed: no pdftotext or
  pypdf on the machine).
- I found no source on Blizzard's NPC "talk" animation authoring specifically, beyond the rig facts in Q2.
- Breathing/idle micro-motion: no game-specific source found.

## Q2. How many facial bones / blend shapes do mid-budget MMOs use?

### Takeaway
Hard counts are rarely published. **World of Warcraft's original models had only a jaw bone**. Pandaren (2012) and
the Warlords of Draenor remodels (2014) moved to a bone-driven face with brows, eyes, cheeks and mouth, about **10×
the bones** of the classic races. Valve's Source used about 35 FACS morphs. I found no published numbers for SWTOR,
GW2 or ESO.

### Cited Findings
- A Blizzard lead animator wrote that older WoW models had only a jaw bone, and the updated models add movement to
  brows, eyes, cheeks and mouth so NPCs can smile, look angry and talk. The facial system carried over from the
  Pandaren (Mists of Pandaria) — quoted in [Wowhead news 226814](https://www.wowhead.com/news/warlords-of-draenor-female-human-model-226814?page=14) / [Blizzplanet Tauren artcraft](https://warcraft.blizzplanet.com/blog/comments/artcraft-new-character-model-the-male-tauren) (extract; exact page not pinned)
- Art Director Chris Robinson (relayed by Zarhym, BlizzCon 2011): "the pandaren model has 10 times the bone structures
  of the classic races, allowing for many more facial animations" — [Warcraft Wiki: Updated character models](https://warcraft.wiki.gg/wiki/Updated_character_models)
- Patch 6.1.0 adjusted facial bones to re-sculpt faces, so WoW's face *shape* is partly bone-driven — [Warcraft Wiki](https://warcraft.wiki.gg/wiki/Updated_character_models)
- WoW's M2 format supports skeletal animation, morph targets and texture animation (third-party docs) — [warcraft-rs animation guide](https://warcraft-rs.readthedocs.io/en/latest/guides/animation-system.html) (extract)
- Valve Source: 35 standard shape keys on stock humanoid faces — [VDC](https://developer.valvesoftware.com/wiki/Creating_Flex_VTA_files_with_3D_Studio_Max) (extract)
- GW2 deliberately avoided close-up facial animation in conversations — [Engadget 2011](https://www.engadget.com/2011-11-22-guild-wars-2-devblog-highlights-cinematic-conversations.html)

### Inferences
- The WoW precedent fits Feyji's art direction (stylized MMO of the late 2000s/early 2010s). A jaw-only face was
  acceptable in 2004 because of distance and stylisation. A **modest bone face (jaw, 2 eyes, 4 lids, 2–4 brow bones,
  2–4 mouth-corner/lip bones, cheeks) was enough for WoD-era smiles, anger and talk**. Bones also make the same rig
  re-sculptable per character (as in patch 6.1), which suits generated faces.

### Gaps
- No published bone or blend-shape counts found for SWTOR, GW2, ESO, or the exact WoD count (only "10×").

## Q3. Parametric face generation: how creators structure morphs and keep random faces appealing

### Takeaway
Industry systems are **a base head + a library of additive morph targets (and/or offset bones) on fixed topology**,
exposed through sliders. FaceGen (used by Bethesda) is the statistical version: a PCA "face space" of 50 symmetric +
30 asymmetric shape modes, with age, gender and race as linear directions in that space, and a "caricature" control
equal to the distance from the group mean. That distance measure is the natural lever for keeping random faces in an
appealing range. Studios generating crowds (Ubisoft, patents) start from **real or curated example faces / archetype
clusters** and vary *within* them, not from uniform random sliders.

### Cited Findings
**FaceGen (statistical model behind Oblivion/Skyrim-era Bethesda faces)**
- FaceGen uses PCA. It has 50 symmetric and 30 asymmetric shape modes ("currently"), stored in decreasing magnitude so
  you can drop trailing modes to save cost — [FaceGen SDK manual, In Depth](https://facegen.com/dl/sdk/doc/manual/indepth.html)
- Texture modes have the same mean + weighted-sum structure (signed RGB8 maps with a float scale) — [FaceGen SDK In Depth](https://facegen.com/dl/sdk/doc/manual/indepth.html)
- Age (in years) and gender (−1 male … +1 female) are offset linear controls in the symmetric space; race controls are
  built from differences between racial means — [FaceGen SDK In Depth](https://facegen.com/dl/sdk/doc/manual/indepth.html). The FAQ describes the age/gender/race sliders as linear regressions on their data — [FaceGen FAQ](https://facegen.com/faq.htm)
- **Caricature** = Mahalanobis distance of the face from its group mean (0 = average face, 1 = typical). An
  attribute-neutral variant excludes the age/gender subspace — [FaceGen SDK In Depth](https://facegen.com/dl/sdk/doc/manual/indepth.html); [Modeller 3.5 manual](https://facegen.com/modeller35_help.htm)
- Random faces: draw standard-normal coefficients in Mahalanobis space, transform to face space, offset by the group
  mean; asymmetric components are drawn directly from a standard normal. Gender is unimodal by default, and the
  manual suggests a bimodal draw if you want clearly male/female faces — [FaceGen SDK In Depth](https://facegen.com/dl/sdk/doc/manual/indepth.html)
- The age control goes down to 15 — [FaceGen FAQ](https://facegen.com/faq.htm)

**Skyrim / RaceMenu (shipping morph structure)**
- Skyrim splits head morphs into files: `FemaleHeadCharGen.tri` holds the character-creation morphs, and
  `FemaleHead.tri` holds the phoneme and expression morphs for in-game animation — [Nexus forum: vanilla FaceGen sliders](https://forums.nexusmods.com/topic/13507926-resource-for-creating-vanilla-facegen-sliders-for-custom-races) (extract)
- TRI files store per-vertex offsets for a specific NIF mesh. New sliders = TRI keyframes + a definition mapping them
  to slider variables — [Nexus wiki: Deforming a Skyrim SE mustache](https://wiki.nexusmods.com/index.php/Deforming_a_Skyrim_SE_mustache:_TRIs_%26_NIFs); [SKSE/RaceMenu morph API](https://skyrim.nexusmods.com/mods/36925/); [tri CharGen tools](https://www.nexusmods.com/skyrimspecialedition/mods/12774) (extract)
- A Blender add-on imports and exports FaceGen TRI files as shape keys — [Nexus mod 72539](https://www.nexusmods.com/skyrimspecialedition/mods/72539) (extract)

**Mass Effect (BioWare)**
- The character creator and most NPC heads use "morph targets" on a base head. Each target is a set of **bone and
  vertex offsets** weighted 0–1. Targets only work on the exact base mesh (vertex order and count) — [LegendaryExplorer wiki: MorphTargets and Morphable Heads](https://github-wiki-see.page/m/ME3Tweaks/LegendaryExplorer/wiki/Working-with-MorphTargets-and-Morphable-Heads) (extract)
- Head morphs also carry "offset bones" for fine tweaks; users report eye/lash clipping when they push them — [Nexus ME LE article](https://www.nexusmods.com/masseffectlegendaryedition/articles/5) (extract)

**Black Desert**
- Black Desert offers direct manipulation: click a shaded region of the face and drag to change its length, width and
  depth, instead of using only sliders — [BDM official wiki](https://www.world.blackdesertm.com/Ocean/Wiki?wikiNo=34); [Engadget 2014](https://www.engadget.com/2014/04/22/black-deserts-character-creation-profiled-in-video/) (extract)
- I found no official Pearl Abyss write-up of the mechanism. One indie developer's BDO-style reimplementation moved
  marked vertex regions with spherical falloff transforms — [GameDev.net thread](https://gamedev.net/forums/topic/690546-black-desert-online-skyrim-style-character-creation/5352970/) (extract; not BDO's own method)

**Keeping procedural crowds appealing and varied**
- Ubisoft La Forge built procedural NPC face tools from scans of about 1,000 heads, because they needed more and more
  varied characters — [Ubisoft La Forge](https://montreal.ubisoft.com/?p=32655) (extract)
- A patent describes **archetypes as clusters in a latent space**, with variation added *within* a cluster. Faces are
  blendshape-weight vectors, and extra features (e.g. hair, details) are tagged per archetype so they match — [USPTO 12688649](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/12688649) (extract)
- "Creating Crowd Characters Through Procedural Deformation" (Lindig, SIGGRAPH): combinatorial part-swapping is
  limited to its finite set of combinations. Procedural craniofacial deformation gives many unique faces that share
  one UV map and topology — [SIGGRAPH history](https://history.siggraph.org/?p=79498) (extract)
- A procedural-character-generation chapter concludes that altering a base character and/or combining modular parts
  suits most game applications — [Springer chapter](https://link.springer.com/chapter/10.1007/978-3-319-53088-8_7) (extract)
- Experiments with procedural character generation — [Game Developer: "Poor Man's Sky"](https://gamedeveloper.com/programming/poor-man-s-sky-experiments-with-procedural-character-generation) (title only)

### Inferences
- For Feyji, the FaceGen recipe translates directly to code-generated SDF params: represent each face as a vector of
  SDF parameters. Build **a small hand-curated set of good faces (archetypes)**, then generate NPCs as `archetype mean +
  Gaussian noise along PCA (or hand-picked) directions`. Clamp the result to a maximum Mahalanobis distance (a
  "caricature" cap around 1–1.5), and add a small, separately capped asymmetry term. Age and weight become linear
  direction vectors (e.g. sag, fat pads, jaw softness, brow prominence) added with a scalar, as FaceGen does for age.
- Uniform random sliders sample the corners of the box, where faces look the most extreme and the least appealing.
  Gaussian sampling around good examples keeps most faces near "typical". This follows from the FaceGen design; I
  found no explicit study saying so.
- Because Feyji bakes in Blender, per-NPC shape could be baked to unique meshes, but the *expression* shape keys
  must then be regenerated per face. Alternatively, keep one topology and express identity as offset bones (the
  Mass Effect / WoW 6.1 approach), so one expression set works for every face.

### Gaps
- No primary technical source on WoW's customisation internals, Black Desert's deformation method, or Mass Effect's
  official slider implementation (community sources only).
- No study found that measures appeal against distance from the mean for game faces.

## Q4. Procedural / SDF heads in code and keeping facial planes crisp

### Takeaway
Inigo Quilez models characters (Selfie Girl, Happy Jumping) as unions of simple SDF primitives joined with
**smooth-min**, whose `k` is literally the blend radius. Media Molecule's Dreams sculpts are lists of simple SDF
edits too. Crispness comes from **small, local k per joint**, rigid "clamped-difference" smin variants that leave
shapes unchanged outside the blend zone, smooth-max/subtraction to carve planes, and avoiding over-blending, which
IQ explicitly warns "blobifies" shapes.

### Cited Findings
- IQ's smooth-min article: in the normalised forms, **k is the blend radius** in distance units ("the thickness of
  the blended area") and also the maximum inflation. The quadratic polynomial is his default (fast, never
  overestimates distance, close to circular) — [IQ: smooth minimum](https://iquilezles.org/articles/smin/)
- The "clamped difference" (CD) polynomial and circular variants join the original surfaces exactly, so shapes are
  unchanged where they are more than k apart (rigid). Exponential/sigmoid/root variants distort both shapes
  everywhere — [IQ: smooth minimum](https://iquilezles.org/articles/smin/)
- smax(a,b) = −smin(−a,−b), so the same blends carve as well as add — [IQ: smooth minimum](https://iquilezles.org/articles/smin/)
- IQ demonstrates sculpting a human face from primitives with smin "like clay", and warns that heavy blends
  "blobify" shapes — [IQ: smooth minimum](https://iquilezles.org/articles/smin/)
- IQ's distance-functions page lists primitives, boolean/smooth combinations and domain distortions (twist, bend,
  elongate, round, onion) — [IQ: distance functions](https://iquilezles.org/articles/distfunctions)
- Selfie Girl (2020, Shadertoy) is an animated character as one big SDF expression, lit with a key/fill/bounce
  3-light rig and fake subsurface scattering. Happy Jumping (2019) was his first animated character and "gets out of
  model very often" — [Shadertoy: Selfie Girl](https://www.shadertoy.com/view/csB3zy); [IQ articles index](https://iquilezles.org/articles/); [IQ "Painting a Character with Maths" video mirror](https://yt.dorper.me/v/yt/8--5LwHRhjk) (extract)
- Media Molecule's Alex Evans (SIGGRAPH 2015): "lists of simple SDF elements is still how all sculptures are made in
  Dreams" — [Evans, Learning from Failure, SIGGRAPH 2015 slides](https://advances.realtimerendering.com/s2015/AlexEvans_SIGGRAPH-2015-sml.pdf); [Umbra Ignite video](https://www.mediamolecule.com/blog/article/alex_at_umbra_ignite_2015_learning_from_failure_video) (extract)

### Inferences
- Lifeless SDF faces usually come from a single large global `k` (everything rounded to the same softness) and from
  forms built as sums of ellipsoids with no flat planes. To get crisp planes: build the skull and jaw from boxes,
  elongated/rounded boxes and capped cones rather than spheres. Use a small k (a few mm at head scale) where planes
  meet (brow ridge to eye socket, cheekbone to cheek plane, jaw corner, nose bridge), a larger k only for soft
  tissue, and smax with planes to cut the sides of the face, the under-jaw plane and the nose sides. Use the rigid CD
  smin so the blend never inflates distant features.
- Meshing resolution matters for crispness. Marching-cubes at too coarse a voxel size rounds small-k creases away, so
  remesh at fine resolution or use dual contouring/sharp-feature extraction, then decimate in Blender. Normal-map
  baking can bring back crease detail that the low-poly mesh loses. (General pipeline reasoning; not sourced here.)
- "Not human" often comes from proportions and the eyes rather than surface detail: eyeball size and placement,
  visible sclera, lids that wrap the eyeball with thickness, and specular highlights. For runtime life, IQ's fake
  subsurface plus a 3-light rig is a cheap shading recipe worth copying into the Three.js material.

### Gaps
- I did not get a breakdown of the Selfie Girl head construction itself (needs the Shadertoy source or video).
- No source found on Dreams' face-specific techniques or on open-source procedural head generators beyond these.
