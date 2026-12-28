# Face shading and outlines in toon/stylized real-time renderers (for a Three.js 3-step toon + inverted-hull pipeline)

Context: Feyji characters use a 3-step toon ramp (MeshToonMaterial-like), an inverted-hull outline (back-face shell pushed ~1 cm along normals) and pixelated textures. Symptoms in game: odd outlines and odd shading patches on facial parts. Sources were gathered 2026-12-27. Primary sources: the ASW Academy "Guilty Gear Toon Line Control" slides, Motomura's GDC 2015 handout (reached only through summaries, the PDF timed out), the Unity Toon Shader docs, the three.js OutlineEffect source and Valve's TF2 papers. Most Genshin material is community reverse-engineering and is marked as such.

## 1. Why inverted-hull outlines look bad on faces, and what fixes them

### Takeaway
The hull draws a line wherever its pushed-out back faces show past the front surface. Faces have many concave valleys (nostrils, lip corners, eyelid folds, ears), so a constant-width hull pushed along the raw normals makes stray inner lines and gaps. Hard edges and UV seams split normals, so the hull tears apart there. Arc System Works, who popularised the method, fixed this per vertex: width in vertex-colour alpha (0 = no line), a depth push-back in vertex-colour blue to hide inner lines, a separate smoothed normal set used only for the outline, and width scaled by camera distance × tan(FOV/2). The cheap fallback is to turn the outline off on the face, or mask it with a width texture.

### Cited Findings
- Arc System Works games have used the inverse hull method since Xrd. Post-process outlines were rejected as "inflexible to adjust line thickness and color for each part separately". — [ASW Academy, Guilty Gear Toon Line Control Techniques (ENG)](https://www.docswell.com/s/ASW_Academy/5LVY67-GG-Toonline-Eng)
- **Width from vertex colour alpha.** The hull's displacement is scaled by vertex-colour A. 0.5 is the standard width, 0.0 means no line and 1.0 is double width. Width is tuned per part: thin on hair and small details, thick on large volumes. — [ASW Toon Line Control, slides 49–51](https://www.docswell.com/s/ASW_Academy/5LVY67-GG-Toonline-Eng)
- **Eyelids and eyelashes** get vertex colours set so lines do not appear there against the artist's intent. Facial lines that appear only at some expressions, angles or distances are removed by editing the vertex colours on those parts. — [ASW slides 49, 67](https://www.docswell.com/s/ASW_Academy/5LVY67-GG-Toonline-Eng)
- **Z-offset (push the hull away from the camera).** Hull vertices are shifted away from the camera, which hides inner lines and leaves only the outer rim. The amount is per vertex, in vertex-colour B. — [ASW slides 54–55](https://www.docswell.com/s/ASW_Academy/5LVY67-GG-Toonline-Eng)
- **Floating lines in valleys** come from the gap the expanded hull leaves in a concavity. The fix is to "close the gap" by setting the vertex colour to about 0 in valleys, muscle gaps and cylinder rims (about 0.1 in the wrinkle example). For a nose bridge seen at a shallow angle, the same gap control keeps the contour so the face reads as having depth. — [ASW slides 71–76](https://www.docswell.com/s/ASW_Academy/5LVY67-GG-Toonline-Eng)
- **Broken lines at crease normals.** Hard edges split the normals, so the hull breaks into disjoint pieces. Spherized or custom lighting normals also push the hull the wrong way. ASW's fix is a second, smoothed normal set used only for the outline, written into the **tangent** on import. They chose tangents over vertex colours because tangents follow bone deformation and vertex colours do not. This needed a change to the engine's import pipeline. — [ASW slides 57–62](https://www.docswell.com/s/ASW_Academy/5LVY67-GG-Toonline-Eng)
- **Camera-distance scaling.** Hull displacement is scaled by camera-to-vertex distance: thinner up close, relatively wider far away. Distance alone is not enough. Use width ∝ distance × tan(FOV/2), passed from game code or derived from the projection matrix (e.g. 1/Proj[0][0]). — [ASW slides 43–46](https://www.docswell.com/s/ASW_Academy/5LVY67-GG-Toonline-Eng)
- Motomura's Xrd talk stored control data in vertex normals, vertex colours and UVs, because textures are too resolution-dependent for close-ups. One vertex-colour channel offset the shading threshold so artists could darken areas, and it doubled as occlusion. — [GDC Vault: GuiltyGearXrd's Art Style](https://gdcvault.com/play/1022031/GuiltyGearXrd-s-Art-Style-The); [handout PDF](https://www.ggxrd.com/Motomura_Junya_GuiltyGearXrd.pdf) (the PDF timed out for me; this point comes through the search summary)
- **Xrd inner lines** are painted into textures, not drawn by the hull. Fan reverse-engineering says the UVs were split and nudged for each "hand drawn" line to avoid jaggies (unofficial). — [Polycount thread](https://polycount.com/discussion/comment/2187341); [SIGGRAPH Asia 2018 course, Manga-stylized rendering in VR (texture-based lines citing Motomura)](https://history.siggraph.org/wp-content/uploads/2025/09/2018-SA_Courses_Guertault_Manga-Stylized-Rendering-in-VR.pdf)
- **Unity Toon Shader (UTS) outline features:**
  - Outline Mode: "Normal Direction" (push along normals) or "Position Scaling" (scale the mesh).
  - Outline Width Map: a grayscale linear texture, white = thicker. The Getting Started guide's only face-specific advice is to use this map to remove outlines around the eyes.
  - "Offset Outline with Camera Z-axis".
  - Camera Distance for Outline Width: "Farthest Distance to vanish" (width 0) and "Nearest Distance" (full width).
  - Baked Normal Map: vertex normals baked from another model, for the outline.
  - Blend Base Color to Outline, and an Outline Color Map.
  - Sources: [UTS Outline docs](https://docs.unity3d.com/Packages/com.unity.toonshader@0.13/manual/Outline.html); [UTS Getting Started](https://docs.unity3d.com/Packages/com.unity.toonshader@0.13/manual/GettingStarted.html)
- **Smoothed normals in a spare channel.** Common Unity practice bakes smoothed normals into UV2 or vertex colour so lighting is unchanged. The trade-off is losing vertex colour for masks. For skinned characters the baked smoothed normal should be stored in tangent space. — [Delt06 urp-toon-shader Outline wiki](https://github.com/Delt06/urp-toon-shader/wiki/Outline); [Zery Chen smooth-normal generator](https://zerychen.github.io/2024/05/19/smooth-normal-generator)
- The quick alternative is to recompute normals with a 180° smoothing angle. Outlines improve "at some cost to lighting accuracy". — [NiloCat UnityURPToonLitShaderExample](https://www.Github.com/ColinLeung-NiloCat/UnityURPToonLitShaderExample/blob/master/SimpleURPToonLitOutlineExample_Shared.hlsl); [URPSimpleGenshinShaders README](https://github.com/NoiRC256/URPSimpleGenshinShaders), which also has a separate `NiloZOffset.hlsl`
- **Three.js reports of the same tearing.** OutlineEffect looks fine on curved surfaces but disjointed on flat or hard edges. The suggested fix is a smooth-normal copy of the geometry for the hull. — [three.js forum: OutlineEffect with flat surfaces](https://discourse.threejs.org/t/outlineeffect-with-flat-surfaces/16157); [Unreal forum: gaps in inverted-hull outlines](https://forums.unrealengine.com/t/best-way-to-fix-gaps-in-toon-outlines-when-using-inverted-hull-method/1319625); [Babylon forum](https://forum.babylonjs.com/t/render-outline-buggy/17938/13)
- A face rim light was masked off because modified face normals distort it. — [Juan Salice, ArtStation](https://juansalice.artstation.com/projects/LR5y6R)

### Inferences
- In our case: a ~1 cm world-space shell with no distance scaling is very wide relative to a face's features (nostril and lip valleys are only a few mm deep). That would explain lines inside the nose, lips, eyelids and ears. GLB vertex splits at UV seams and hard edges (pixel textures often have many seams) would explain the broken lines.
- Fix order by effort:
  1. Disable or mask the outline on the face material or region (width 0 on face vertices). Cheapest, and often enough.
  2. Smoothed outline normals baked in Blender into a spare attribute, with seam vertices welded by position before averaging.
  3. Per-vertex width (alpha) and Z push-back (blue) painted in Blender: 0 in the nostrils, mouth, eye sockets and ear interior, and lower width on the face overall.
  4. Width scaled by view depth and FOV so the line has a constant screen width (in pixels), instead of a world-space 1 cm.
- A silhouette-only look comes from a generous Z push-back. It keeps the jaw and cheek contour and drops the inner lines.

### Gaps
- I could not read Motomura's PDF directly (it timed out), so the Xrd-specific outline numbers come only from the later ASW Academy deck, which covers the Guilty Gear series.
- No numeric Z-offset values are published in the ASW deck.

## 2. Face shading tricks: edited normals, SDF face shadow maps, threshold maps, fixed face light, softer ramp

### Takeaway
Under a hard 2–3 step ramp, tiny normal noise on a face (the nose, mouth corners, eye sockets) turns into big blotches. Studios either replace the face normals with smooth proxy normals (Xrd hand-edits them; many transfer them from a sphere or ellipsoid), or skip N·L on the face entirely and drive the shadow from an authored texture indexed by the light angle around the head (Genshin-style SDF/threshold maps). Faces are also often kept brighter than the body on purpose.

### Cited Findings
- Motomura: in cel shading "the slightest difference in the surface normal may end up as a huge blotch". Automatic normals rarely match artist intent, so Xrd hand-edited vertex normals. Maya's normal/colour editing tools were "severely lacking". Xrd avoided normal maps. Designers controlled the cel shading entirely, and faces were kept bright with shadows tuned to look like anime. — [GDC Vault Xrd talk](https://gdcvault.com/play/1022031/GuiltyGearXrd-s-Art-Style-The); [Game Watch (JP) report](https://game.watch.impress.co.jp/docs/news/20150307_691725.html)
- Hand normal editing is labour-intensive and must be redone when topology changes. This is the stated motivation for SDF/texture face shadows. — [Sydian Andrew Chen, Stylized facial shadow workflow](https://sydianandrewchen.github.io/projects/3-stylized-facial-shadow-workflow)
- **Sphere/ellipsoid normal transfer in Blender.** Use a proxy sphere plus a Data Transfer modifier (custom normals). Caveat: Blender cannot apply that modifier on a mesh with shape keys, and expressive faces have them. Add-ons work around this: Shading Normal Editor (free, non-destructive), Fondant Custom Normals ("Anime Face Proxy Mesh", riggable), and BNPR "Abnormal" sphering, which warns the result "might look weird on more realistic 3D models". — [BlenderArtists Customizing Normals series](https://blenderartists.org/t/customizing-normals-tutorial-series/1369038); [BNPR abnormal sphering](https://bnpr.gitbook.io/bnpr/shaders/toon-shading-nbpr-abnormal-normal-sphering); [80.lv: Shading Normal Editor](https://80.lv/articles/get-clean-normals-for-stylized-shading-with-this-free-blender-tool); [80.lv: Custom Normals add-on](https://80.lv/articles/achieve-clean-stylized-rendering-with-custom-normals-add-on-for-blender); [Blender manual: normals / Data Transfer](https://docs.blender.org/manual/en/2.80/modeling/meshes/editing/normals.html); [Blender Studio: cartoon shading with geometry nodes](https://studio.blender.org/blog/cartoon-character-shading-with-geometry-nodes)
- **Genshin-style SDF face shadow (community reverse-engineering).** A grayscale map in face UV space stores, per texel, the light angle at which that texel goes into shadow, for light on one side through 0–180°. The shader takes head-forward·light and head-right·light in the XZ plane, then:
  - Flips the map (or mirrors U) when RdotL > 0: `LightMap = RdotL > 0 ? mapR : mapL`.
  - Shades with `step((-FdotL + 1)/2, LightMap)`.
  - Needs the head bone's forward/right vectors from a script, because the default uses the whole character's forward.
  - Blurry edges come from texture compression, so the map needs high-quality compression.
  - Sources: [URPSimpleGenshinShaders README](https://github.com/NoiRC256/URPSimpleGenshinShaders); [Anime Shading Plus: face shadow map baking](https://erichu33.github.io/ASPDocs/en/articles/face-shadow-map-creation-and-baking-workflow.html); [Godot anime-style face shader](https://godotshaders.com/shader/anime-style-face-shader/); [ZLZ head direction system](https://zlz-studio.github.io/features/Head-Direction-System/)
- **Authoring the SDF map.** Draw or generate binary shadow shapes at several key light angles, compute an SDF of each, interpolate between neighbouring angles, and average or merge them into one gradient texture. Asymmetric face UVs need an X offset when the map is mirrored. — [Sydian Andrew Chen](https://sydianandrewchen.github.io/projects/3-stylized-facial-shadow-workflow); [SDF Shadowmap notes (Notion)](https://destiny-fine-0ac.notion.site/SDF-Shadowmap-9527f23116aa42dc89e3c9e17a54ddf3)
- Other community notes: rotate the light direction around the XZ plane rather than offsetting the sampled values, and reshape the curve so the shadow does not move too fast with front light. In HoyoToon, the face texture alpha also holds a blush mask, and there is a "Flip Face Lighting" toggle. — [Juejin: Genshin character shader analysis (CN)](https://juejin.cn/post/7207631397094948920); [HoyoToon wiki](https://github.com/Melioli/HoyoToon/wiki/Using-the-Genshin-Shader)
- The official miHoYo Unity talk (Zhenzhong Yi, 2021) covers the Genshin console pipeline and shadows. I did not retrieve its face-shadow slides, so all Genshin face specifics above are unverified against miHoYo. — [Unity Dojo slides (docswell)](https://www.docswell.com/s/UnityJapan/KWRPQ5-210617-unity-dojo20211mihoyozhenzhongyi)
- **Threshold offset maps.** Xrd's vertex-colour threshold offset (above) is the vertex-level version of this. A per-texel "shadow threshold" texture biases where the ramp step lands: always lit under the eyes and on the nose tip, always shaded in the eye sockets. — [GDC Vault Xrd talk](https://gdcvault.com/play/1022031/GuiltyGearXrd-s-Art-Style-The)
- Blue Protocol presented its cel-anime character pipeline at CEDEC 2020 and 2021. Reported details include a dedicated mole shader and moles that scale with distance from the face. I could not retrieve the face shading or outline specifics. — [CGWORLD CEDEC 2020 (JP)](https://cgworld.jp/feature/202011-cedec2020-bluep-2.html); [Game*Spark CEDEC 2021 (JP)](https://www.gamespark.jp/article/2021/08/27/111420.html); [GameBusiness CEDEC 2021 implementation (JP)](https://www.gamebusiness.jp/article/2021/09/13/19051.html)
- Hi-Fi Rush (GDC 2024, Tanaka and Komada) lists a "toon face shadow implementation" in a UE4 deferred toon renderer at 60 fps. No details are public outside GDC Vault. — [80.lv](https://80.lv/articles/the-making-of-hi-fi-rush-s-3d-toon-rendering-style); [GDC Vault](https://gdcvault.com/play/1034330/3D-Toon-Rendering-in-Hi)
- **Softening the ramp.** UTS controls the shading border with "Base Color Step" and "Base Shading Feather": low feather looks graphic, high feather blends regions. Anime Shading Plus recommends more gradient keys for a stylized-realistic, rather than pure cel, look. — [UTS Getting Started](https://docs.unity3d.com/Packages/com.unity.toonshader@0.13/manual/GettingStarted.html); [Anime Shading Plus cel-shading example](https://erichu33.github.io/ASPDocs/en/articles/character-rendering-example-stylize-celshading-p.html)

### Inferences
- The "odd shading patches on facial parts" are almost certainly the Motomura blotch problem. Our 3-step ramp quantises N·L on a face whose normals come from mesh topology (nostrils, philtrum, eye-socket rims, ear folds).
- Cheapest fixes, best first:
  1. **Proxy normals for face shading.** Transfer face normals from an ellipsoid fitted to the head in Blender (Data Transfer), keeping the real normals for the nose and ears if wanted. This must be done before shape keys are applied. Alternatively, compute the normal in the shader from an analytic ellipsoid centred on the head bone: `n = normalize((p - c) / r²)`, with no asset change.
  2. **Wider feather or 2 steps on skin**, so a small normal error cannot flip a whole band.
  3. **SDF face map.** Most control, but needs an authoring tool and head-bone vectors. The anime look it gives may not fit "stylized-realistic MMO".
- With pixelated textures, a per-texel threshold map is natural: paint it at the same pixel density as the albedo.

### Gaps
- No official miHoYo or Blue Protocol source describing face normals or SDF was retrieved.
- Hi-Fi Rush face specifics are behind GDC Vault.

## 3. Rim light, fresnel, fake subsurface, keeping faces lit in dark scenes

### Takeaway
Valve's TF2/Dota approach is the canonical stylized-realistic recipe: wrapped ("half-Lambert") diffuse through an artist-authored 1D warp ramp (which can carry a warm, reddish terminator band), an ambient term, and a view-dependent rim (1−N·V)^4 masked by texture. Toon renderers fake subsurface on skin with an SSS ramp sampled by N·L and N·V, or a coloured shadow step. A rim on the face should be masked or toned down when the face uses edited normals.

### Cited Findings
- TF2 "Illustrative rendering": a diffuse light warping function, a new rim-light formulation, and a balance of photoreal and NPR shading. The GDC 2008 slides list an artist-tuned Fresnel term, a rim Fresnel term (1−(n·v))^4 and a rim mask texture. — [Mitchell, Francke, Eng, NPAR 2007 paper](https://www.cs.princeton.edu/courses/archive/fall07/cos597B/papers/mitchell-team-fortress.pdf); [NPAR07 slides](https://cdn.fastly.steamstatic.com/apps/valve/2007/NPAR07_IllustrativeRenderingInTeamFortress2_Slides.pdf); [GDC 2008 Stylization with a Purpose](https://cdn.fastly.steamstatic.com/apps/valve/2008/GDC2008_StylizationWithAPurpose_TF2.pdf)
- Dota 2 heroes all use one hero shader with two mask textures. Per community copies of the old guide, Mask 1 holds detail, diffuse/Fresnel, metalness and self-illumination, and Mask 2 holds specular intensity, rim intensity, specular tint and exponent. Valve's Character shader uses masks to tune rim lighting and phong. The rim reads as indirect light from the environment. — [Dota 2 Shader Mask Guide (Steam)](https://media.steampowered.com/apps/dota2/workshop/Dota2ShaderMaskGuide.pdf); [Valve Developer Wiki: Character shader / masks](https://developer.valvesoftware.com/wiki/MasksTexture); [Valve wiki $rimmask](https://developer.valvesoftware.com/wiki/$rimmask)
- **Fake SSS for toon skin.** An SSS ramp sampled by normal and view angle gives "a red translucent feel". UE stylized skin models expose a subdermal colour and a terminator width. — [Anime Shading Plus](https://erichu33.github.io/ASPDocs/en/articles/character-rendering-example-stylize-celshading-p.html); [UE forum: toon shading models experiments](https://forums.unrealengine.com/t/toon-shading-models-stylized-rendering-experiments/218895)
- UTS has Rim Light and MatCap features. MatCap is recommended for hair volume. — [UTS Getting Started](https://docs.unity3d.com/Packages/com.unity.toonshader@0.13/manual/GettingStarted.html)
- Rim light masked on faces with modified normals. — [Juan Salice](https://juansalice.artstation.com/projects/LR5y6R)
- Xrd kept faces bright on purpose. — [Game Watch (JP)](https://game.watch.impress.co.jp/docs/news/20150307_691725.html)

### Inferences
- The half-Lambert form `(N·L)*0.5+0.5`, then a ramp texture lookup, is standard TF2 practice. I could not extract the formula from the PDF, so it is stated from common knowledge.
- For Feyji's 3-step ramp, make the gradientMap per material:
  - **Skin:** shadow step tinted warm (desaturated red-orange, not grey), with a thin, more saturated band at the terminator. This is a 1D texture with 4–8 texels on NearestFilter. Free, because MeshToonMaterial already samples `gradientMap`.
- **Keeping faces lit in dark scenes:**
  - Floor the face's shadow step (e.g. min ramp = 0.45), or add a small emissive "face fill" scaled by a face mask.
  - Or add a camera-relative fill light used only for character materials, applied through onBeforeCompile as an extra term, so it does not light the world.
  - Toon styles keep faces readable this way. Direct sources for the dark-scene case were not found.

### Gaps
- I found no source specifically on "keeping faces lit in dark scenes" in stylized games.
- I found no official Dota 2 warp-texture skin documentation.

## 4. Mapping to Three.js (WebGL2), with cost

### Takeaway
Almost all of these are cheap per-vertex or per-pixel additions. The expensive part is authoring data in Blender, not the GPU. The stock `OutlineEffect` already keeps the outline's screen width roughly constant but uses the mesh's own normals and has no per-vertex width. A custom hull material (one extra draw of each outlined mesh, back faces only) with a baked smooth-normal attribute and vertex-colour width/Z channels reproduces the ASW method.

### Cited Findings
- **three.js OutlineEffect source:**
  - It projects `pos` and `pos + normal`, normalises the clip-space difference, and returns `pos + norm * thickness * pos.w * ratio`. Multiplying by `pos.w` makes the offset roughly constant on screen (my reading of the math).
  - It uses the mesh's own `normal` attribute through the skinning and morph chunks.
  - Defaults: thickness 0.003, black, alpha 1.
  - Per-material `userData.outlineParameters = {thickness, color, alpha, visible, keepAlive}`.
  - A source comment reads "TODO: support outline thickness ratio for each vertex" (ratio is fixed at 1.0).
  - WebGLRenderer only. Use `ToonOutlinePassNode` with WebGPURenderer.
  - Sources: [OutlineEffect.js source](https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/jsm/effects/OutlineEffect.js); [OutlineEffect docs](https://threejs.org/docs/pages/OutlineEffect.html)
- Delt06 stores smoothed normals in UV2 so that "the appearance of the object will not change". — [Delt06 Outline wiki](https://github.com/Delt06/urp-toon-shader/wiki/Outline)
- ASW stores the outline normal in the tangent because tangents follow skinning. — [ASW slides 61–62](https://www.docswell.com/s/ASW_Academy/5LVY67-GG-Toonline-Eng)

### Inferences (implementation map; Three.js specifics from API knowledge, verify against our r-version)
| Technique | Three.js mapping | Data path (Blender → GLB) | Runtime cost |
|---|---|---|---|
| Face outline off | Separate face material with `userData.outlineParameters.visible=false`, or our hull skipping the face primitive | Split the face into its own material slot | Zero (saves a draw) |
| Per-vertex width + Z push | Custom hull ShaderMaterial (BackSide), or onBeforeCompile on a MeshBasicMaterial clone: `transformed += outlineN * width * color.a` after `skinning_vertex`, then `gl_Position.z += zPush * color.b * gl_Position.w` (or move along the view direction) | `COLOR_0` RGBA painted in Blender (glTF exports one colour set by default) | ~0 ALU; one extra skinned draw per mesh (already paid) |
| Smoothed outline normals | Read a custom attribute (`_OUTLINE_NORMAL`, glTF custom attributes need a leading underscore) or overwrite `tangent`, and skin it like the normal: `skinMatrix` applied in the vertex shader | Bake in Blender: average normals by welded position, ignoring seams and sharp edges. Store in the tangent (follows skinning in three's `skinnormal_vertex` when USE_TANGENT) or a custom attribute that we transform with `skinMatrix` ourselves | One extra vec3/vec4 attribute; negligible |
| Screen-constant width | `offset *= gl_Position.w * k` (like OutlineEffect), or ASW's `dist * tan(fov/2)` with `1.0/projectionMatrix[1][1]` | none | Negligible |
| Ellipsoid/sphere face normals | (a) Blender Data Transfer → glTF exports custom split normals, so this is free at runtime; or (b) onBeforeCompile replacing `objectNormal` for face vertices with `normalize((position - c)/r²)` in head-bone space, blended by a vertex mask | (a) needs shape-key-safe workflow; (b) head centre/radii uniforms | (a) zero; (b) a few ALU per vertex |
| SDF face shadow | onBeforeCompile on the face's MeshToonMaterial: replace the `getGradientIrradiance` / toon lights fragment chunk; uniforms `headForward`, `headRight` from the head bone each frame; sample the face map, mirror U by sign(R·L) | Grayscale map in face UV (can share UV0) | 1 texture fetch + few ALU per face pixel; one uniform update per character per frame |
| Threshold-offset map | In the toon chunk: `dotNL + (texture(threshMap, uv).r - 0.5) * k` before the gradient lookup | Paint at pixel-texture density, or use a vertex-colour channel | 1 fetch (or 0 if vertex colour) |
| Skin ramp / warm terminator | Per-material `gradientMap` (DataTexture, NearestFilter), 4–8 texels | none | Zero beyond the existing lookup |
| Rim / fresnel | onBeforeCompile: `pow(1.0 - saturate(dot(n, v)), 4.0) * rimMask` added to `outgoingLight`; mask from a texture channel or vertex colour; mask it off on the face if normals are edited | Mask channel | A few ALU per pixel |
| Face fill in the dark | Uniform `faceFill` floor on the ramp result times a face mask; or a character-only light term | Face mask (vertex colour or material split) | Negligible |

- For skinned hulls in three: the hull must be a SkinnedMesh sharing the same skeleton (OutlineEffect does this by swapping materials on the same object). A custom attribute normal must be skinned explicitly. three skins `objectNormal` and, with `USE_TANGENT`, `objectTangent`, which is why the tangent is the easy carrier.
- Pixelated textures plus the hull: outline colour can sample the albedo darkened (UTS "Blend Base Color to Outline"), so face lines read as darker skin rather than black ink. This softens leftover inner lines.

### Gaps
- I did not benchmark anything. Costs are qualitative (extra attributes and ALU are trivially cheap next to the existing extra hull draw).
- I did not verify how Blender's glTF exporter handles custom normals combined with shape keys on our exact pipeline.

## 5. What non-toon stylized MMOs did, and when the outline is worth keeping

### Takeaway
WoW-era stylized MMOs shipped with no outlines and no normal maps. Form and light were painted into the diffuse (top-lit), on top of soft Lambert-ish lighting, so faces never banded. Valve's TF2 and Dota added a warped diffuse ramp and masked rim light instead of ink lines. For a "stylized-realistic MMO + pixel textures" target, a face outline is optional: keep a silhouette line on the body if it helps readability, but faces look better with no outline or a silhouette-only outline, painted light and a soft or warm ramp.

### Cited Findings
- WoW (community accounts, not official): "No normal maps in wow", only colour, specular and occasionally reflection maps. It was a low-spec engine. Detail was baked or painted into the diffuse, sometimes starting from ZBrush AO/cavity bakes. Hand-painted textures assume top lighting, with the green channel as the main value guide. Some posters disagree on how much baking versus painting was used. — [Polycount 1742640](https://polycount.com/discussion/comment/1742640); [Polycount 1742316](https://polycount.com/discussion/comment/1742316); [Polycount: texturing Siege of Orgrimmar](https://polycount.com/discussion/125737/texturing-siege-of-orgrimmar-wow); [80.lv: Creating a WoW-looking character](https://80.lv/articles/creating-a-wow-looking-character); [Bubenova thesis on hand-painted texturing](https://www.theseus.fi/bitstream/handle/10024/107534/Thesis_ZuzanaBubenova.pdf?sequence=1)
- TF2 and Dota 2 rely on a diffuse warp and masked rim and Fresnel for stylization, with no inverted-hull ink outlines in those papers' lighting models. — [TF2 NPAR 2007 paper](https://www.cs.princeton.edu/courses/archive/fall07/cos597B/papers/mitchell-team-fortress.pdf); [GDC 2008 slides](https://cdn.fastly.steamstatic.com/apps/valve/2008/GDC2008_StylizationWithAPurpose_TF2.pdf); [Dota 2 mask guide](https://media.steampowered.com/apps/dota2/workshop/Dota2ShaderMaskGuide.pdf)
- Where outlines are kept (ASW), they are tuned per vertex everywhere, including the face, and the work is significant. — [ASW Toon Line Control](https://www.docswell.com/s/ASW_Academy/5LVY67-GG-Toonline-Eng)

### Inferences
- **Keep the outline** where it carries readability: the character silhouette against busy jungle backgrounds, at gameplay distance, with a screen-constant width that fades to 0 at long distance (UTS "Farthest Distance to vanish").
- **Drop or mask it** on the face, hands, small props and anywhere seams are dense. That is the 80/20 fix for our symptoms.
- If we are pursuing the WoW/SWTOR-like "stylized-realistic MMO" look rather than anime cel, the better face recipe is:
  - Painted shading in the pixel face texture: under-brow, under-nose and under-lip shadows, cheek warmth.
  - Smooth or ellipsoid face normals.
  - A soft 2-step or wrapped ramp with a warm shadow.
  - A faint masked rim.
  - No ink lines on the face.

### Gaps
- No primary Blizzard, BioWare (SWTOR) or Valve-Dota source on face shading specifically. I found nothing at all on SWTOR's face shading.
- I found no source that directly compares outline and no-outline faces for MMO readability. The keep-or-drop advice is my inference.
