# Eyes that look alive in stylized-realistic real-time characters

Scope: techniques for character eyes in stylized 3D games, with a browser (Three.js) budget in mind. The research ran to about 15 tool calls. Primary sources on the named games' own eye pipelines (WoW, SWTOR, GW2, Overwatch, Fortnite, Sea of Thieves) were **not found** in public material, as the Gaps sections record. The strongest sourced material covers digital-human eye shader structure (Unity HDRP, Reallusion), the Polycount and Godot "dead/bug eye" diagnosis, Valve's Dota 2 art guides, and the blink and saccade statistics.

## Modelled eyeballs vs painted eyes vs flat eye cards

### Takeaway
Older MMOs with low-poly faces painted much of their facial detail into the texture. Their modern remakes moved to modelled features, and current stylized and digital-human pipelines use a separate eyeball mesh (often two layers: sclera/iris plus a cornea shell). Flat or painted eyes survive in anime/VTuber work and very low-res styles, which then need extra tricks to read from the side.

### Cited Findings
- Blizzard's WoW model-update ("Artcraft") posts say the original models used simple geometry and low-res textures, so many expressions were simply painted on. The new models get fully modelled features; teeth are the example where "a simple paint job just isn't an option". Eyes are not singled out. — [Blizzard Artcraft: Updating Faces (IT)](https://worldofwarcraft.blizzard.com/it-it/news/15029247); [Wowhead WoD female human model](https://www.wowhead.com/news/warlords-of-draenor-female-human-model-226814?page=14)
- WoW Death Knight eyes of every race share one texture for "eyes and eye smoke", which suggests the eye look is texture-driven. — [Patreon post (secondary)](https://www.patreon.com/posts/48998131)
- A WoW patch 2.4 change to human female eyes added "some sparkle that wasn't there before", which points to a painted or texture highlight rather than new geometry. — [Engadget tag page (secondary)](https://www.engadget.com/tag/human-eyes)
- Unity HDRP's eye model is a **two-layer material**: layer 1 is the cornea and surface fluids, and layer 2 is the sclera and iris seen through it. It supports cornea refraction, caustics, pupil dilation, limbal darkening and SSS. — [Unity HDRP: Understand eyes](https://docs.unity3d.com/Packages/com.unity.render-pipelines.high-definition@17.0/manual/understand-eyes.html)
- Polycount advice for stylized eyes is to model the iris flat or slightly inset, with the sclera as a separate piece. Another poster says a texture mapped on a plain sphere with no parallax looks "last gen". — [Polycount thread](https://polycount.com/discussion/97962); [Polycount comment](https://polycount.com/discussion/comment/1568854)
- Another guide says "Eyes without a proper corneal bulge look lifeless. I always model the cornea as a separate, convex mesh." — [Tripo3D eye modelling guide (secondary, AI-tool vendor blog)](https://www.tripo3d.ai/vi/blog/explore/3d-modeling-eyes)
- For flat or anime eyes, MAO's fix for bad side views adds two extra meshes with **inverted normals**: a convex eye-white mesh built from the edge loop of the existing eye whites, and a convex duplicate of the iris. If the face has blendshapes, the duplicates must copy them. — [80.lv: prettier eyes from the sides](https://80.lv/articles/here-s-how-you-make-3d-characters-eyes-look-prettier-from-the-sides)
- There is a published Blender tutorial for rigging flat eyes on stylized characters. — [80.lv: rig flat eyes](https://80.lv/articles/tutorial-how-to-rig-flat-eyes-for-stylized-3d-characters-in-blender/)
- Roblox's official docs cover texturing eyes as a decal/texture workflow, which is the low-poly end of the spectrum. — [Roblox: Texturing eyes](https://create.roblox.com/docs/art/characters/creating/texturing-eyes)
- In Dota 2, in-game lighting is subtle, so sculpted detail is lost in normal maps. Artists paint or bake light into the colour texture instead. — [Valve Dota 2 Character Texture Guide (PDF)](https://media.steampowered.com/apps/dota2/workshop/Dota2CharacterTextureGuide.pdf); [Steam Support texture guide](https://support.steampowered.com/kb/8700-SJKN-4322/dota-2-character-texture-guide)

### Inferences
- For a pixel-textured, stylized-realistic MMO look in Three.js, the best fit is a **modelled eyeball sphere**, set slightly into the socket, carrying a hand-painted iris texture, plus an optional low-poly cornea bulge or a fake one in the shader. Lid shadow and the highlight get painted or faked, not ray-traced. This matches both the "paint the light into the texture" Dota rule and the modern WoW move to modelled features.
- Flat painted eyes on the face texture are what make a face read as "mask-like" or dead once the head turns and the gaze can't follow.

### Gaps
- I found no primary source on the eye construction in SWTOR, Guild Wars 2, Overwatch, Fortnite, Sea of Thieves or Arcane. Searches of 80.lv, Blizzard news and Polycount gave only general art-direction material, such as the Overwatch silhouette talk: [PC Gamer on the GDC 2017 Overwatch talk](https://www.pcgamer.com/how-torbjrn-became-the-art-inspiration-for-all-of-overwatch), [80.lv Character Art of Overwatch](https://80.lv/articles/the-character-art-of-overwatch). Don't claim what those games do without checking.

## Iris and pupil size, sclera colour, limbal ring, iris gradient

### Takeaway
The sourced parameters exist as named controls (iris UV radius, limbus dark scale, sclera brightness), but none of the fetched sources gave default numbers. The art-direction rules are to brighten the eye area for focus, darken the limbal ring, keep the sclera off pure white, and rest the iris slightly under the upper lid.

### Cited Findings
- Reallusion's CC/iClone eye shaders expose **Iris UV Radius** (fixes an "unnatural ring around the iris"), Iris Depth Scale, Iris Inner Scale, Iris Brightness, **Sclera Brightness**, Sclera UV Radius (makes the eyes look bigger), **Limbus Dark Scale** (thickness of the iris outline), Limbus UV Width and an Eye Shadow Radius flesh-tone range for the corner. — [Reallusion Auto Setup: Eyes and Eye Occlusion](https://manual.reallusion.com/CC_and_IC_Auto_Setup_Plugin/ENU/CC_and_iC_Auto_Setup/1.2/02_for_Unreal/Eye-and-Eye-Occlusion.htm); [Reallusion Digital Human Eye](https://manual.reallusion.com/CC_and_IC_Auto_Setup_Plugin/ENU/CC_and_iC_Auto_Setup/1.2/Digital-Human-Eye.htm)
- The limbus is "the darkened region between the cornea and sclera", and limbal darkening is a first-class feature of the HDRP eye shader. — [Unity HDRP: Understand eyes](https://docs.unity3d.com/Packages/com.unity.render-pipelines.high-definition@17.0/manual/understand-eyes.html)
- Reallusion uses an iris normal texture to fake refraction from the aqueous humour. — [iClone 8 Digital Human Eye Shader](https://manual.reallusion.com/iClone-8/Content/ENU/8.0/41-Digital-Human-Shader/Eyes/Digital-Human-Eye-Shader.htm)
- Unity's digital-human demo code cites a corneal IOR of about 1.376, but notes the geometry works well at a **lower 1.2**, which affects how much the cornea distorts the iris. — [Unity demo-team digital human commit](https://plastichub.unity.cn/unity-tech-cn/com.unity.demoteam.digital-human/commit/583ebaca-de1e-479d-afb5-c70f17a01d70) (via search summary; not opened directly)
- Valve's Dota 2 art guide says to brighten detail areas such as eyes and teeth to draw attention to the face, and to raise value contrast inside facial elements. Hero value gradients run darkest at the feet and lightest at the head. — [Dota 2 Character Art Guide (Scribd copy, verify against Valve)](https://www.scribd.com/doc/298310210/Dot-a-2-Character-Art-Guide); [Steam Support Dota 2 guides](https://help.steampowered.com/faqs/view/0688-7692-4D5A-1935)
- The iris should generally rest slightly under the upper lid for an appealing eye. — [shots.net: how animators open the window to the soul](https://www.shots.net/news/view/the-eyes-have-it-how-animators-open-the-window-to-the-soul)
- A texturing guide recommends a more diffuse sclera with a wet look near the tear line. — [Tripo3D guide (secondary)](https://www.tripo3d.ai/vi/blog/explore/3d-modeling-eyes)

### Inferences
- Practical recipe for a painted iris, combining the above:
  - a dark limbal ring at the iris edge (the "Limbus Dark Scale" idea);
  - an iris lighter or more saturated toward the pupil or bottom (the "Iris Inner Scale" range idea);
  - a sclera tinted toward warm grey or cream that darkens toward the corners (the "Eye Shadow Radius" flesh-tone corner);
  - an iris placement that tucks under the upper lid.
- A pure-white, evenly lit sclera fights Valve's "value contrast at the face" rule because it becomes the brightest thing on screen. It should be the second brightest, after the catchlight.

### Gaps
- No source gave numeric iris-to-eye ratios (for example, iris diameter as a fraction of the visible eye opening), a pupil size or a sclera RGB. I couldn't verify the commonly quoted human figures (iris about 11–12 mm on a roughly 24 mm eyeball), so treat them as unsourced.

## Catchlights and specular

### Takeaway
Real-time stylized work fakes the catchlight. There are three sourced approaches: a highlight that tracks the camera, built from reflection or view vectors in the shader; a reflection vector blended with UVs so a painted highlight moves; and real glossy specular on a separate cornea layer. A bumped or smoothed normal keeps the highlight from breaking at the iris edge.

### Cited Findings
- Cherylynn Lima (Senior Character Artist) published a Blender node setup for an eye shine that **tracks the camera**, with adjustable softness and colour. The article doesn't give the geometry or UV details. — [80.lv: eye shine that tracks the camera](https://80.lv/articles/artist-shows-how-to-create-an-eye-shine-effect-that-tracks-the-camera)
- ruki's NPR eye highlight technique blends the reflection vector with the texture coordinates "so that they are not static". It's a painted highlight texture driven by view-dependent UVs. — [80.lv: non-photorealistic eyes](https://80.lv/articles/a-neat-technique-for-setting-up-non-photorealistic-eyes); related: [80.lv anime eyes with realistic highlights](https://80.lv/articles/a-closer-look-at-anime-style-eyes-with-realistic-highlights-in-blender)
- Polycount suggests a smoothed or bumped normal so the highlight doesn't break at the iris edge, and a parallax shader to fake iris depth. Their example of an eye that works has a "very wet highlight on the ball and at the junction of the lower eyelid". — [Polycount thread](https://polycount.com/discussion/97962); [Polycount comment](https://polycount.com/discussion/comment/1568658)
- 80.lv also covers a custom **parallax** eye shader for faking iris depth. — [80.lv: parallax shader for eyes](https://80.lv/articles/3d-artist-showed-custom-made-parallax-shader-for-creating-eyes)
- Unity's HDRP Eye material has a Depth Offset block that expects a Parallax Occlusion Mapping output for realistic results. — [Unity HDRP master stack: Eye](https://docs.unity3d.com/Packages/com.unity.render-pipelines.high-definition@14.0/manual/master-stack-eye.html)

### Inferences
- For Three.js, the cheapest options that look alive are:
  - **(a)** Compute a highlight UV in the eye fragment shader from the view-space reflection vector, add a small soft dot to the iris, and offset it slightly toward the key light. This is one texture lookup or an analytic disc.
  - **(b)** Use a cornea shell with `MeshPhysicalMaterial` (clearcoat or high specular, low roughness, transparent) and an environment map. It costs more and needs an env map.
  - **(c)** Sample the iris with a parallax UV offset (`uv += viewDirTangent.xy * depth * irisMask`) for apparent depth without refraction.
- A catchlight fixed in texture space only works while the head faces the camera. One that follows the camera never "dies".

### Gaps
- No primary source showed which named MMOs paint the catchlight versus render it. The WoW "sparkle" note is the only hint.

## Eyelids, lash line, tear duct, lid shadow, eye-occlusion shell: why eyes look stuck-on or bug-like

### Takeaway
The main sourced cause of bug-eyed, uncanny eyes is the **lack of darkening from the brow, lids and lashes**. Shadow-map bias means the lid shadow won't land on the eyeball on its own, so it has to be faked with an occlusion shell or a projected AO term. A tear line or meniscus strip and a clean lid edge also help.

### Cited Findings
- Without AO and proper shading, eyes look "bright, bug-eyed and uncanny", especially at a distance. — [Polycount comment](https://polycount.com/discussion/comment/1568114)
- Eyes feel detached when they're "not getting darkened by a layer of brow ridge, eye lids and lashes". — [Polycount comment](https://polycount.com/discussion/comment/1568465)
- "A projected AO shadow is the way to go". A separate AO shell can be penetrated by the lens or cornea geometry. — [Polycount comment](https://polycount.com/discussion/comment/1569350)
- Every shadow has a bias, so lid shadows usually don't land on the eyeball and you "have to fake it somehow". Softer lighting helps. — [Godot forum: socketed eyeballs with lid shadows](https://forum.godotengine.org/t/3d-model-shadow-issue-how-to-have-eyeballs-socketed-with-proper-cast-shadows-from-the-lids/140489)
- Reallusion's Eye Occlusion shader is a separate thin mesh, with "a small mesh that is protruding out from the corner". Its controls are Depth Offset (pushes it back), Shadow 1/Shadow 2 Strength, and Bottom Blur Range, Blur Strength and Expand (to remove gaps). A separate **TearLine** mesh has specular, metallic and optional normals. — [Reallusion Auto Setup: Eyes and Eye Occlusion](https://manual.reallusion.com/CC_and_IC_Auto_Setup_Plugin/ENU/CC_and_iC_Auto_Setup/1.2/02_for_Unreal/Eye-and-Eye-Occlusion.htm)
- Unity's HDRP Eye material has an ambient-occlusion input. — [Unity HDRP master stack: Eye](https://docs.unity3d.com/Packages/com.unity.render-pipelines.high-definition@14.0/manual/master-stack-eye.html)
- For stylized sculpts, "cleaning up that eyelid and making it less wobbly goes a long way". — [Polycount comment](https://polycount.com/discussion/comment/2692999)
- One fix for an eye that read as "dead" was fewer polygons/rings plus smooth shading. — [itch.io post](https://itch.io/post/8620481)

### Inferences
- Bug-eye checklist:
  1. The eyeball is fully lit while the skin around it is shaded.
  2. There is no upper-lid shadow band.
  3. The sclera is uniformly white to the lid edge.
  4. The eyeball sits proud of the lids. There should be no visible gap or sharp intersection, and the lids need thickness that wraps over the ball.
  5. There is no lash line, a dark band that thickens toward the outer corner.
  6. There is no pink caruncle at the inner corner.
- Cheap Three.js fix:
  - In the eye shader, multiply the sclera and iris by an AO term. This can be a baked texture in eye UV space (dark upper band and dark corners), or analytic: `smoothstep` on the eye-local Y, shifted by the upper-lid blendshape weight so the shadow moves with the blink.
  - Paint the lash line and a dark lid rim on the skin texture right at the lid edge.
  - Paint a pink inner-corner caruncle on the skin.
- An eye-occlusion shell, a transparent multiply mesh over the eye, is the digital-human approach. It works, but it adds a transparent draw and sorting problems. Putting the term in the eye shader is cheaper for a browser.

### Gaps
- No source gave numeric lid thickness, AO band width or lash-line width.

## Eye depth in the socket, brow overhang, sclera darkening at the edges

### Takeaway
The sources agree that the brow ridge and lids must shade the eyeball. Socket depth itself had no quantified guidance.

### Cited Findings
- The brow ridge, lids and lashes should darken the eyeball. — [Polycount comment](https://polycount.com/discussion/comment/1568465)
- Reallusion's Eye Shadow Radius picks a flesh-tone range for the eye corner, so the corners blend toward skin colour rather than staying white. — [Reallusion Auto Setup](https://manual.reallusion.com/CC_and_IC_Auto_Setup_Plugin/ENU/CC_and_iC_Auto_Setup/1.2/02_for_Unreal/Eye-and-Eye-Occlusion.htm)
- Faces in Guilty Gear Xrd are kept bright by dedicated per-character light sources, not natural stage shadows, and face shadows are tuned to look anime-like. Stylized pipelines **control** face and eye shading by hand rather than trusting scene lights. — [Game Watch report on the GDC 2015 Xrd talk (JP)](https://game.watch.impress.co.jp/docs/news/20150307_691725.html); [GDC Vault: GuiltyGearXrd's Art Style](https://gdcvault.com/play/1022031/GuiltyGearXrd-s-Art-Style-The)

### Inferences
- Make the sclera darken toward its edges radially, in eye UV space, with a falloff toward the lid contour (darker at the top and corners). This reads as the wet, curved ball being shadowed by the socket.

### Gaps
- No sourced number for eyeball inset or brow overhang.

## Runtime: look-at, convergence, saccades, blinks, lids following pitch

### Takeaway
Measured human statistics give usable numbers:
- blinks of about 150–500 ms, of which about 50 ms fully closed;
- about 16–20 blinks a minute at rest (some datasets give a mean near 40/min, high variance);
- fewer blinks during focused play;
- saccades that start after a latency of 180–220 ms, last about 20–30 ms + 2–2.7 ms per degree, and are at least 50–100 ms apart.

The upper lid should follow eye pitch. Large eye darts or head turns should trigger a blink. Statistical saccades were judged more natural than stationary or purely random eyes.

### Cited Findings
- Blinks average about **250 ms**, at about **20 blinks/min**. Blink rate can be a personality trait: nervous characters blink more. — [US patent 7663628 (believable speaking 3D characters)](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/7663628)
- Blink duration runs **150–500 ms** with about **50 ms fully closed**. The adult rate is **16–20/min**. — [PMC10915461](https://pmc.ncbi.nlm.nih.gov/articles/PMC10915461)
- The TalkingEyes dataset gives blinks per minute with a Gaussian mean of **40.10** and SD **15.42**. They sample a per-clip rate and convert it to intervals, which gives variation rather than a fixed period. — [TalkingEyes (arXiv 2501.09921)](https://arxiv.org/pdf/2501.09921)
- Playing video games dropped blink rate to about **1/3** of baseline in fast-paced play and about **1/2** in slow-paced play. This could justify fewer blinks for NPCs that are focused or in combat. — [PubMed 21275516 (blink rate on VDT tasks)](https://pubmed.ncbi.nlm.nih.gov/21275516/) (via search summary; that abstract is about VDT tasks, and the game-play figure may come from a different paper in the same results. Verify before relying on it.)
- Saccade parameters:
  - reaction time of **180–220 ms**;
  - minimum gap between saccades of **50–100 ms**;
  - duration roughly linear for 5–50°, at a slope of **2–2.7 ms/deg** plus an intercept of **20–30 ms**. — [ENEURO.0296-23.2024](https://www.eneuro.org/content/eneuro/early/2024/02/07/ENEURO.0296-23.2024.full.pdf) (via search summary)
- A character-animation patent moves the eye only when the target exceeds about **3° vertically / 7° horizontally**, a dead zone. — [US patent 6657628 (social primitives in animated characters)](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/6657628)
- "Eyes Alive" (Lee, Badler and Badler, SIGGRAPH 2002, ACM TOG 21(3) 637–644) built **talking vs listening** saccade models from eye-tracker data: magnitude, direction, duration, velocity, inter-saccade interval. It compared stationary eyes, random saccades and statistical saccades. Later work notes it used first-order statistics only and **ignored gaze–eyelid coupling and vergence**. — [SIGGRAPH history entry](https://history.siggraph.org/?p=118454); [Penn repository](https://repository.upenn.edu/hms/51); [Deng et al. 2005 (CGA)](https://graphics.cs.uh.edu/wp-content/uploads/papers/2005/CGA_eyemotion.pdf)
- USC SmartBody's "talk" saccade mode randomizes eye movement from the Eyes Alive data model, which serves as a reference implementation. — [SmartBody Eye Saccade docs](https://smartbody.ict.usc.edu/HTML/documentation/SB/Eye-Saccade_8552851.html)
- Disney Research found viewers rated blinks drawn from **real human data** as more natural than symmetric blinks built from common animation guidelines. Real blinks are asymmetric. — [Disney Research: Modeling and Animating Eye Blinks (PDF)](https://la.disneyresearch.com/wp-content/uploads/Modeling-and-Animating-Eye-Blinks-Paper.pdf); [CMU RI entry](https://ri.cmu.edu/?p=121999)
- When the eye looks down, the upper lid comes down too, and many realistic rigs do this automatically. Blender Studio's facial-rigging course teaches "eyelid auto following" and "auto blinking" as standard rig features. — [Blender Studio facial rigging: eyes](https://studio.blender.org/training/facial-rigging/chapter/eyes/); [Blender Studio: auto blink](https://studio.blender.org/training/facial-rigging/auto-blink/)
- Darts and blinks:
  - add a slight eye dart when a character stares in one direction for a long time;
  - darts are often paired with blinks;
  - "always add a blink for very extreme eye darts, if you can". — [Bloop Animation: eyes and eyebrows](https://www.bloopanimation.com/lesson/eyes-and-eyebrows-2)
- Blink speed should vary with emotion: slow for fatigue or sadness, quick for excitement or nerves. — [Animation Mentor blog (via search summary; page returned 403)](https://www.animationmentor.com/blog/tutorial-animate-blinks-eye-movement/)
- *Stop Staring* (Jason Osipa), Part III, covers modelling and animating eyes and brows, but its specific advice wasn't accessible. — [O'Reilly: Stop Staring Part III](https://www.oreilly.com/library/view/stop-staring-facial/9780471789208/pt03.html); [Ch. 8 Constructing Eyes and Brows](https://www.oreilly.com/library/view/stop-staring-facial/9780471789208/ch08.html)

### Inferences
- A concrete runtime spec for a browser NPC, using the numbers above. Budget is a few bones or morphs per head and no extra draws.
  - **Blink:**
    - Sample the gap to the next blink from a distribution, not a fixed period: for example, exponential or Gaussian around 3–4 s, which is about 15–20/min, clamped to at least 0.8 s.
    - Lower the rate when the NPC is focused or in combat.
    - Duration is about 150–250 ms total and asymmetric: a fast close of about 60–80 ms, about 30–50 ms held closed, a slower open of about 100–150 ms.
    - Sometimes do a double blink.
    - Force a blink on gaze shifts over about 25–30°, and on large head turns.
  - **Saccades:**
    - Keep a dead zone of about 3° vertical and 7° horizontal.
    - When the target moves out of it, wait about 180–220 ms, then snap: a saccade lasts 20–30 ms + 2.5 ms per degree, so about 45 ms for 10°.
    - While "holding" a look-at, add micro-darts of 1–3° every 0.5–2 s, alternating between the listener's two eyes and mouth during conversation.
    - Use different talk and listen interval tables, as in Eyes Alive.
  - **Convergence:** aim each eye separately at the target point, not one shared direction, and clamp yaw to about ±30–35° and pitch to about ±20–25°. Eyes that look parallel at close range give the "dead stare". *(Clamp angles unsourced; tune.)*
  - **Lids follow pitch:** drive the upper-lid close weight, plus a small amount of the lower lid, from eye pitch. When the eyes look down the upper lid drops. When they look up it rises, exposing a little less sclera than the raw rotation would.
  - **Head lead:** the eyes move first and the head follows. This is standard animation guidance, but I didn't confirm a source for it in this pass.
  - Every bone that `procedural.postPose` touches must be in `PROCEDURAL_BONES` (project invariant).

### Gaps
- I couldn't extract the Disney blink paper's numbers (PDF text extraction unavailable), such as the closing/opening phase split or how blinks correlate with gaze shifts. The phase split above is an inference.
- Eyes Alive full text was unreachable (the Penn URL redirects), so the talking and listening interval distributions are not quoted.
- There is a three-way conflict on blink rate: about 20/min (patent), 16–20/min (PMC), and a mean of 40/min (TalkingEyes, a video corpus that probably includes speech-driven blinks).

## Pitfalls specific to toon/cel shading and outlines around eyes

### Takeaway
Stylized and toon pipelines hand-control face lighting. Arc System Works puts outlines on eye contours through controlled interior lines rather than leaving them to the generic inverted-hull outline. Generic outlines and cel ramps on eyeballs create noise and "stuck-on" rims.

### Cited Findings
- Arc System Works has used **inverted-hull** outlines since Xrd, with a dedicated toon-line control lecture. — [ASW Academy: Guilty Gear Toon Line Control Techniques (ENG)](https://docswell.com/s/ASW_Academy/5LVY67-GG-Toonline-Eng)
- The "Motomura line" technique, texture-drawn interior lines named after director Junya Christopher Motomura, is applied to the eyes and the nose line, among others. This comes from a fan discussion, so verify it. — [Polycount comment](https://polycount.com/discussion/comment/2187341); [CGWorld Xrd Revelator feature (JP)](https://cgworld.jp/feature/201607-cgw215t2-guilty-2.html)
- Xrd characters have about 40k polygons, no normal maps, designer-controlled cel shading, and dedicated per-character face lights to keep faces bright. — [Game Watch (JP)](https://game.watch.impress.co.jp/docs/news/20150307_691725.html)
- Manga-style rendering in VR, SIGGRAPH Asia 2018 course. Not read in detail. — [Guertault: Manga Stylized Rendering in VR (PDF)](https://history.siggraph.org/wp-content/uploads/2025/09/2018-SA_Courses_Guertault_Manga-Stylized-Rendering-in-VR.pdf)

### Inferences
- **Exclude the eyeballs from the inverted-hull outline pass.** A hull around a sphere draws a thick black ring that reads as goggles or bug eyes. Draw the lid line as a painted or texture line, or as a thin hull on the lid geometry only.
- **Don't put the eyeball on the hard cel ramp.** A two-tone terminator crossing the iris looks broken. Shade the eye with a fixed or soft ramp plus the painted lid shadow, and keep the highlight constant (the camera-tracking dot).
- Face normals or per-character face lights, as in Xrd, stop harsh shadows from cutting across the eye area.

### Gaps
- No public source details the eye shader in Xrd, Genshin-likes or Arcane, so the outline and ramp exclusions above are inference.
