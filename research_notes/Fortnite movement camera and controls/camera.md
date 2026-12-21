# Fortnite Battle Royale third-person camera: rig, ADS, sensitivity, feel (for a Three.js reimplementation)

Confidence labels used throughout:
- **OFFICIAL**: from Epic, either documentation or shipped source/asset data.
- **LYRA**: read directly from Lyra Starter Game source or binary assets (UE5.x, public GitHub mirror). Lyra is Epic's sample and is commonly said to follow Fortnite's camera design, but it is *not* Fortnite's shipped tuning.
- **MEASURED**: community measurement or calculator.
- **ESTIMATED**: my inference.

Units: Unreal uses centimetres, X = forward, Y = right, Z = up. Pitch is positive when looking up.

Method note: Fortnite's own camera tuning is closed. The most concrete numeric data available is Lyra's. I decoded it from the C++ in a public mirror ([readyplayerme/Lyra-Sample, Source/LyraGame/Camera](https://github.com/readyplayerme/Lyra-Sample/tree/main/Source/LyraGame/Camera)), and also parsed the binary `.uasset` files (curve keys and blueprint property overrides) fetched via Git LFS from the same mirror. The asset paths were:
- `Content/Characters/Cameras/CM_ThirdPerson.uasset`
- `Content/Characters/Cameras/ThirdPersonOffsetCurve.uasset`
- `Plugins/GameFeatures/ShooterCore/Content/Camera/CM_ThirdPersonADS.uasset`
- `Plugins/GameFeatures/ShooterCore/Content/Camera/ThirdPersonADSOffsetCurve.uasset`

The binary decode was done by hand: the RichCurveKey layout is 3 bytes, then Time and Value as floats, then the tangent floats. Tagged properties were walked against the package name table. The values are internally consistent, but they are a manual decode, so I rate them high rather than certain.

Several key web sources returned HTTP 403 to automated fetching: mouse-sensitivity.com, the Epic help centre, esports.gg, progameguides and fortnite.com news. For those I fell back on search snippets, and I flag that wherever it happens.

---

## 1. Default camera rig: boom length, shoulder offset, pivot, and state changes

### Takeaway
Lyra's third-person camera works differently from a spring arm:
- The pivot is at eye height, about 170 cm above the feet.
- The camera offset is a function of view pitch, applied in the rotated view frame.
- At level pitch the camera sits about 3 m behind the pivot, 60 cm to the right and 10 cm below the pivot.
- Looking down pulls the camera back and up (to 3.75 m behind, 60 cm above). Looking up pulls it in to 2.5 m.
- Crouching lowers the pivot by 30 cm, eased in over 0.2 s.

Fortnite's exact numbers are not public. The look (camera right of the character, character left of centre, reticle at screen centre) is consistent with this model.

### Cited Findings

**Pivot point (LYRA, high confidence)**
- `GetPivotLocation()` returns `ActorLocation + Up * ((DefaultHalfHeight - ActualHalfHeight) + BaseEyeHeight)`. The pivot is therefore at eye height above the capsule centre. The `(Default - Actual)` term cancels the capsule shrinking when crouched, so the pivot does not jump. — [Lyra LyraCameraMode.cpp](https://github.com/readyplayerme/Lyra-Sample/blob/main/Source/LyraGame/Camera/LyraCameraMode.cpp)
- Lyra character values:
  - `InitCapsuleSize(40, 90)`: radius 40 cm, half-height 90 cm.
  - `SetCrouchedHalfHeight(65)`.
  - `BaseEyeHeight = 80`, `CrouchedEyeHeight = 50`.
  - The pivot is therefore 90 + 80 = **170 cm above the feet** when standing.
  - Source: [Lyra LyraCharacter.cpp](https://github.com/readyplayerme/Lyra-Sample/blob/main/Source/LyraGame/Character/LyraCharacter.cpp)
- Pivot rotation is the pawn's view (control) rotation. Pitch is clamped to `[ViewPitchMin, ViewPitchMax]`. — [Lyra LyraCameraMode.cpp](https://github.com/readyplayerme/Lyra-Sample/blob/main/Source/LyraGame/Camera/LyraCameraMode.cpp)

**Offset application (LYRA, high confidence)**
- `View.Location = PivotLocation + PivotRotation.RotateVector(TargetOffsetCurve->GetVectorValue(PivotRotation.Pitch))`. The offset vector is looked up by **pitch**, then rotated by the full view rotation (yaw and pitch). The camera orbits the pivot and the offset changes with pitch. — [Lyra LyraCameraMode_ThirdPerson.cpp](https://github.com/readyplayerme/Lyra-Sample/blob/main/Source/LyraGame/Camera/LyraCameraMode_ThirdPerson.cpp)
- `CM_ThirdPerson` uses the `ThirdPersonOffsetCurve` CurveVector asset. `bUseRuntimeFloatCurves` is not set in the blueprint, so the asset is what runs. Decoded keys, as (pitch° → cm):
  - **X (forward; negative means behind):** (−90.4 → −375), (−40 → −325), (+89.6 → −250). Cubic, with user tangents 0.736, 1.255 and 0.890.
  - **Y (right):** a single key, (0 → **+60**), so a constant 60 cm right shoulder offset.
  - **Z (up, in the view frame):** (−90 → **+60**), (0 → **−10**), then constant −10 for upward pitch.
  - Source: binary decode of [ThirdPersonOffsetCurve.uasset](https://github.com/readyplayerme/Lyra-Sample/tree/main/Content/Characters/Cameras)
- The same blueprint also carries an unused runtime-curve alternative:
  - X: (−90 → −400), (0 → −350), (30 → −300), (60 → −200), (90 → −160).
  - Y: 60.
  - Z: (−90 → 60), (0 → −10).
  - Source: binary decode of [CM_ThirdPerson.uasset](https://github.com/readyplayerme/Lyra-Sample/tree/main/Content/Characters/Cameras)

**Crouch (LYRA, high confidence)**
- When `bIsCrouched`, the target crouch offset is `(0, 0, CrouchedEyeHeight − BaseEyeHeight)`, which is −30 cm with Lyra's values.
- It is blended with `CrouchOffsetBlendMultiplier = 5.0`, meaning the blend percentage rises by `5 × dt` (full blend in **0.2 s**), using `InterpEaseInOut` with exponent 1.0.
- Source: [Lyra LyraCameraMode_ThirdPerson.cpp/.h](https://github.com/readyplayerme/Lyra-Sample/blob/main/Source/LyraGame/Camera/LyraCameraMode_ThirdPerson.h)

**Other states**
- UEFN's creator camera devices show the kinds of parameters Epic exposes:
  - The Fixed Angle camera defaults to **FOV 80** (range 20–120) and **Distance 1200 cm**. That is a top-down/iso style device, not the BR shoulder camera.
  - Source: [Epic UEFN Fixed Angle Camera docs](https://dev.epicgames.com/documentation/en-us/fortnite/using-fixed-angle-camera-devices-in-fortnite-creative)
- The Fixed Point camera exposes "Look at Offset Distance/Horizontal/Vertical" plus yaw and pitch acceleration and max-speed smoothing. The Fixed Angle camera's FOV is described as the **vertical (Y) axis** FOV. — [Epic UEFN gameplay camera devices](https://dev.epicgames.com/documentation/en-us/fortnite/gameplay-camera-and-control-devices-in-unreal-editor-for-fortnite)

### Inferences
- **ESTIMATED.** At pitch 0, the Lyra X offset is about −300 cm: linear interpolation between the −40° and +89.6° keys gives −302; the cubic gives a similar value. The level-pitch camera is therefore about 3.0 m behind, 0.6 m right and 0.1 m below a 1.7 m pivot, which puts it about 1.6 m off the ground.
- In Three.js (metres, Y-up, camera looking down −Z): pivot = `feet + (0, 1.70, 0)`. Compute `offsetLocal = (right: 0.60, up: curveZ(pitch), back: −curveX(pitch))` and rotate it by the camera quaternion.
- Fortnite BR's default camera is visually closer and tighter than 3 m, and the character fills more of the frame. My **ESTIMATE** is roughly 2–2.5 m back and 0.5–0.7 m right, with a pivot near shoulder or head height. I could not source a Fortnite figure, so tune by eye.
- For sprint, build, vehicles and skydiving, Lyra has only the default and ADS modes. In Fortnite, sprinting widens the FOV (section 2). Vehicles and skydiving/gliding use separate camera modes that orbit freely with mouse/stick independent of the character's heading (general Fortnite behaviour, not sourced here). I recommend implementing each as a separate "camera mode" pushed onto a Lyra-style blend stack.

### Gaps
- I found no source for Fortnite BR's actual boom length, shoulder offset or pivot height.
- I found no source for build-mode, vehicle, skydive or glider camera offsets.
- I found no source on whether Fortnite's camera offset varies with pitch the way Lyra's does. It probably does, given the shared lineage, but that is unconfirmed.

---

## 2. FOV: default value, axis, settings range, sprint and ADS changes

### Takeaway
- Fortnite's base FOV is widely cited as **80°**. Lyra's default is 80° and Lyra's ADS camera is 70°; Unreal's camera FOV is horizontal by default.
- There is no general FOV slider. Since **v28.10 (23 Jan 2024)** there are **"FOV Minimum" and "FOV Maximum"** sliders that apply only to the **sprint** FOV widening. Community-reported caps are about 75 (minimum) and 105 (maximum).

### Cited Findings
- `#define LYRA_CAMERA_DEFAULT_FOV (80.0f)`. The FieldOfView property is clamped 5–170. — [Lyra LyraPlayerCameraManager.h](https://github.com/readyplayerme/Lyra-Sample/blob/main/Source/LyraGame/Camera/LyraPlayerCameraManager.h) / [LyraCameraMode.h](https://github.com/readyplayerme/Lyra-Sample/blob/main/Source/LyraGame/Camera/LyraCameraMode.h) (LYRA)
- `CM_ThirdPersonADS` overrides **FieldOfView = 70.0** and **BlendTime = 0.22 s**, and has CameraTypeTag "…SteadyAimingCamera". — binary decode of [CM_ThirdPersonADS.uasset](https://github.com/readyplayerme/Lyra-Sample/tree/main/Plugins/GameFeatures/ShooterCore/Content/Camera) (LYRA)
- When modes blend, FOV is lerped linearly by blend weight: `FieldOfView = Lerp(FieldOfView, Other.FieldOfView, OtherWeight)`. — [Lyra LyraCameraMode.cpp](https://github.com/readyplayerme/Lyra-Sample/blob/main/Source/LyraGame/Camera/LyraCameraMode.cpp) (LYRA)
- Fortnite v28.10, released 23 Jan 2024, added "FOV Minimum" and "FOV Maximum". They apply only while sprinting; the default FOV is unchanged in normal play. — [EarlyGame](https://earlygame.com/news/fortnite/new-fov-slider-limited-welcome-addition) (secondary press)
- The sliders are under Settings → Game. — [TheSpike.gg](https://www.thespike.gg/fortnite/beginner-guides/fov-settings); Epic's help article "Can I change my FoV in Fortnite?" lists FOV Minimum/Maximum, but only its search snippet was readable (403). [Epic help](https://www.epicgames.com/help/en-US/fortnite-c5719335176219/technical-support-c5719372265755/can-i-change-my-field-of-view-fov-in-fortnite-a5720367100699)
- One guide says the minimum can't be set above 75 and the maximum caps at 105. Recommendations of "Min 75 / Max 105" circulate. — gameboost.com guide via search snippet (unverified, MEASURED or community claim)
- "Fortnite has a locked FOV of 80 horizontal." Switching the calculator to "vertical 80" changes the FOV but not cm/360. — mouse-sensitivity.com forum thread, via search snippet only (403 to fetch) ([thread](https://mouse-sensitivity.com/forums/topic/744-fortnite))
- Earlier history: Epic publicly declined an FOV slider, arguing against optional settings that give a significant advantage. — [PC Gamer](https://pcgamer.com/fortnite-fov-slider)
- In UEFN, the camera device FOV default is 80 (range 20–120), and Epic's docs describe that device FOV as vertical. — [Epic UEFN Fixed Angle](https://dev.epicgames.com/documentation/en-us/fortnite/using-fixed-angle-camera-devices-in-fortnite-creative); [Epic UEFN devices](https://dev.epicgames.com/documentation/en-us/fortnite/gameplay-camera-and-control-devices-in-unreal-editor-for-fortnite)

### Inferences
- **ESTIMATED, high confidence on the maths.** Three.js `PerspectiveCamera.fov` is **vertical**. Convert with `vFov = 2·atan(tan(hFov/2)/aspect)`:
  - 80° horizontal at 16:9 is about **50.5° vertical**.
  - 70° horizontal (Lyra ADS) at 16:9 is about **43.0° vertical**.
  - Lock vertical FOV at the 16:9-derived value so wider screens see more (Hor+); this is the standard UE behaviour.
- **ESTIMATED.** Model sprint FOV as a lerp from the base FOV towards a "FOV Maximum" (default about +5–10°) while sprinting, with a short ease of about 0.2–0.3 s. Exact numbers are unknown.
- **ESTIMATED.** Fortnite's per-weapon ADS: non-scoped "targeting" ADS zooms modestly (roughly 1.1–1.3×; Lyra uses 80→70), while scoped weapons switch to a first-person scope overlay with a much narrower FOV.

### Gaps
- I could not verify the official default and allowed range of the v28.10 sprint FOV sliders. Pages returned 403, and secondary sources conflict (75/105 versus other claims).
- I could not verify whether Fortnite's 80° is horizontal or vertical. The community says horizontal; the UEFN docs say device FOV is vertical. These may be different systems.
- I found no per-weapon ADS or scope zoom factors.
- On recent changes: "Fortnite Infinite" (5 Dec 2026) added a separate **Battle Royale First-Person** Zero Build playlist. Standard and ranked BR stay third person, and there is no first-person toggle in settings. — [GamesRadar](https://gamesradar.com/games/fortnite/fortnite-infinite-makes-major-changes-with-first-person-battle-royale-mode-and-endless-run-system-that-rewards-consecutive-wins); [Pocket Tactics](https://www.pockettactics.com/fortnite/infinite-first-person-mode). Fortnite Ballistic (first-person 5v5, Dec 2024) was shut down 16 Apr 2026 per the same search results.

---

## 3. ADS / targeting camera: position change, blend timing, targeting versus scoped

### Takeaway
In Lyra, ADS is a separate camera mode pushed on top of the default:
- The camera moves in to **75 cm** behind the pivot, keeps the **60 cm** right offset and has **0 cm** vertical offset.
- FOV drops to **70°**.
- The blend-in takes **0.22 s** with an **ease-out, exponent 4** curve. Blend-out uses the default mode's 0.5 s blend time.
- Fortnite distinguishes "targeting" (over-the-shoulder zoom, used by most guns) from "scoped" (sniper or scoped rifle, first-person scope view), each with its own sensitivity multiplier.

### Cited Findings
- `ThirdPersonADSOffsetCurve` decoded keys, all constant single keys:
  - X = **−75**
  - Y = **+60**
  - Z = **0**
  - Source: binary decode of [ThirdPersonADSOffsetCurve.uasset](https://github.com/readyplayerme/Lyra-Sample/tree/main/Plugins/GameFeatures/ShooterCore/Content/Camera) (LYRA, high confidence)
- `CM_ThirdPersonADS`: FieldOfView 70, BlendTime 0.22. — binary decode of [CM_ThirdPersonADS.uasset](https://github.com/readyplayerme/Lyra-Sample/tree/main/Plugins/GameFeatures/ShooterCore/Content/Camera) (LYRA)
- Base camera-mode defaults (C++):
  - `BlendTime = 0.5`
  - `BlendFunction = EaseOut`
  - `BlendExponent = 4.0`
  - The blend alpha advances by `dt / BlendTime`, and the weight is `InterpEaseOut(0, 1, alpha, exponent)`.
  - `CM_ThirdPerson` does not override BlendTime, so returning to the default camera takes 0.5 s.
  - Source: [Lyra LyraCameraMode.cpp](https://github.com/readyplayerme/Lyra-Sample/blob/main/Source/LyraGame/Camera/LyraCameraMode.cpp) (LYRA)
- Mode blending lerps location, rotation (shortest-path normalised delta) and FOV by weight. — [Lyra LyraCameraMode.cpp](https://github.com/readyplayerme/Lyra-Sample/blob/main/Source/LyraGame/Camera/LyraCameraMode.cpp) (LYRA)
- Lyra's ADS sensitivity: `TargetingMultiplier = 0.5` (mouse sensitivity is halved while aiming). Gamepad has separate look and targeting presets. — [Lyra LyraSettingsShared.h](https://github.com/readyplayerme/Lyra-Sample/blob/main/Source/LyraGame/Settings/LyraSettingsShared.h) (LYRA)
- Fortnite PC settings carry separate "Targeting Sensitivity" and "Scope Sensitivity" percentages alongside X/Y sensitivity. Community guides report common values of 30–60% (for example 40/40). — [Dot Esports](https://dotesports.com/fortnite/news/best-mouse-sensitivity-settings-for-fortnite); [setup.gg](https://www.setup.gg/game/fortnite/best-sensitivity/) (community)

### Inferences
- **ESTIMATED.** In Three.js, keep a mode stack `[Default, ADS]`. Each frame, compute each mode's view (position, quaternion, FOV). Blend with weight `w = 1 − (1 − alpha)^4` (InterpEaseOut with exponent 4), where alpha advances by `dt/0.22` going in and `dt/0.5` coming out.
- Lyra's ADS moving the camera from about 3 m back to 0.75 m back is large. Fortnite's targeting zoom is visually subtler: the camera moves modestly closer and the FOV narrows. For Fortnite feel, an ADS distance of about 50–60% of the hip distance plus a 10–20% FOV cut is my **ESTIMATE**.

### Gaps
- I found no official Fortnite ADS blend times or per-weapon zoom values.
- I could not verify Fortnite's default Targeting and Scope sensitivity percentages. One snippet claims 75% for X/Y, which conflicts with other reports and is unreliable.

---

## 4. Shoulder swap / mirrored camera

### Takeaway
Fortnite BR has **no shoulder-swap option**; the camera is fixed over the right shoulder. Lyra also hard-codes +60 cm right.

### Cited Findings
- "You can't shoulder swap from your left to your right shoulder… Epic Games hasn't made a recent statement regarding a shoulder swap option." The article contrasts this with PUBG, which has a swap. — [DBLTap](https://www.dbltap.com/posts/6018415-fortnite-desperately-needs-an-option-to-shoulder-swap) (opinion piece, undated)
- A leak tied shoulder swapping to a first-person mode, but it was never confirmed by Epic. — [ComicBook.com](https://comicbook.com/gaming/news/fortnite-first-person-mode-shoulder-swapping-feature)
- The Lyra ADS and default curves both use Y = +60, a fixed right shoulder. — decoded Lyra assets above (LYRA)

### Inferences
- Implementing a swap is trivial: negate the Y offset and blend over about 0.2 s. It would be a deviation from Fortnite.

### Gaps
- I found no current (2025–2026) official confirmation either way. Absence is based on secondary sources plus the lack of any patch note found.

---

## 5. Camera lag/smoothing, collision, wall behaviour, pitch limits

### Takeaway
- Lyra has **no position or rotation lag**. The camera is rigidly attached to the pivot and control rotation, which is what makes it "crisp": the reticle is the camera centre.
- Collision is a **sphere sweep from a safe point inside the capsule to the desired camera position**, plus 6 predictive "feeler" rays:
  - Pull-in is **instant (snap)** when the main ray hits.
  - It eases **in over 0.1 s** for feeler hits.
  - It eases **back out over 0.15 s**.
- Pitch is clamped to **±89°**.

### Cited Findings
- `UpdateView` sets location and rotation directly from pivot and control rotation each frame, with no interpolation. — [Lyra LyraCameraMode_ThirdPerson.cpp](https://github.com/readyplayerme/Lyra-Sample/blob/main/Source/LyraGame/Camera/LyraCameraMode_ThirdPerson.cpp) (LYRA)
- A third-party tutorial repository exists specifically to *add* rotation lag to Lyra's third-person camera, which implies the stock camera has none. — [NanceDevDiaries/Tutorials CameraRotationLag](https://github.com/NanceDevDiaries/Tutorials) (community)
- `LYRA_CAMERA_DEFAULT_PITCH_MIN = −89`, `PITCH_MAX = +89`. — [Lyra LyraPlayerCameraManager.h](https://github.com/readyplayerme/Lyra-Sample/blob/main/Source/LyraGame/Camera/LyraPlayerCameraManager.h) (LYRA)
- C++ collision defaults (LYRA):
  - `bPreventPenetration = true`
  - `bDoPredictiveAvoidance = true`
  - `CollisionPushOutDistance = 2 cm`
  - `PenetrationBlendInTime = 0.1 s`
  - `PenetrationBlendOutTime = 0.15 s`
  - `ReportPenetrationPercent = 0`
  - Source: [Lyra LyraCameraMode_ThirdPerson.h](https://github.com/readyplayerme/Lyra-Sample/blob/main/Source/LyraGame/Camera/LyraCameraMode_ThirdPerson.h)
- C++ default feelers, given as (pitch, yaw) offset → world weight, pawn weight, sphere radius in cm, trace interval in frames (LYRA):
  - (0, 0) → 1.0, 1.0, **14**, every frame
  - (0, ±16) → 0.75, 0.75, 0, every 3 frames
  - (0, ±32) → 0.5, 0.5, 0, every 5 frames
  - (+20, 0) → 1.0, 1.0, 0, every 4 frames
  - (−20, 0) → 0.5, 0.5, 0, every 4 frames
  - Source: [Lyra LyraCameraMode_ThirdPerson.cpp](https://github.com/readyplayerme/Lyra-Sample/blob/main/Source/LyraGame/Camera/LyraCameraMode_ThirdPerson.cpp)
- **The shipped `CM_ThirdPerson` blueprint overrides the feelers** (decoded, LYRA, high confidence). Each is (pitch, yaw) → world weight, pawn weight, radius in cm, interval in frames:
  - Main ray (0, 0) → 0.5, 1.0, **5 cm**, every frame
  - (0, ±5) → 0.2, 0.75, 0, every 3 frames
  - (0, ±5) a second time → 0.15, 0.5, 0, every 5 frames. The duplicate looks like an authoring quirk where ±10 was likely intended.
  - (+15, 0) → 0.5, 1.0, 0, every 4 frames
  - (−10, 0) → 0.5, 0.5, 0, every 4 frames
  - Source: binary decode of [CM_ThirdPerson.uasset](https://github.com/readyplayerme/Lyra-Sample/tree/main/Content/Characters/Cameras)
- Safe point:
  - Take the point on the aim line closest to the capsule centre.
  - Clamp its Z to within the capsule half-height minus (feeler[0].Extent + pushout).
  - Push it back inside the capsule by that distance.
  - Then sweep from the safe point to the desired camera location.
  - The comment explains the purpose: "Our camera is our reticle… keep that as steady and smooth as possible."
  - Source: [Lyra LyraCameraMode_ThirdPerson.cpp](https://github.com/readyplayerme/Lyra-Sample/blob/main/Source/LyraGame/Camera/LyraCameraMode_ThirdPerson.cpp)
- Blocked-percentage logic:
  - `NewBlockPct = (|Hit − Safe| − PushOut) / |RayTarget − Safe|`.
  - Ray 0 is "hard": the camera snaps to it.
  - Other rays are "soft": the camera interpolates in over 0.1 s.
  - When the obstruction clears, the camera interpolates out over 0.15 s.
  - The final position is `Safe + (Desired − Safe) × pct`.
  - Hits on actors tagged `IgnoreCameraCollision`, and CameraBlockingVolumes in front of the target, are ignored.
  - Source: [Lyra LyraCameraMode_ThirdPerson.cpp](https://github.com/readyplayerme/Lyra-Sample/blob/main/Source/LyraGame/Camera/LyraCameraMode_ThirdPerson.cpp)
- Known bug: the feeler weight lines are overwritten by the push-out recompute, so **the weights have no effect**. — [Unreal forums, Oct 2023 (Lyra 5.3)](https://forums.unrealengine.com/t/feeler-weights-seem-to-be-ignored-in-third-person-camera-avoidance-lyra/1336679)
- When the camera gets too close (below ReportPenetrationPercent), the assist interface `OnCameraPenetratingTarget()` fires. Lyra games use it to hide or fade the character mesh. — [Lyra source](https://github.com/readyplayerme/Lyra-Sample/blob/main/Source/LyraGame/Camera/LyraCameraMode_ThirdPerson.cpp) (LYRA)

### Inferences
- **ESTIMATED.** For Three.js, use a `Raycaster` or a sphere-cast against your physics world, run from the safe point to the desired camera position.
  - Snap in on the centre ray. Ease in over 0.1 s for side rays and ease out over 0.15 s.
  - Use a 5 cm probe radius (Lyra's tuned value; the C++ default is 14 cm) and a 2 cm push-out.
  - Fade the character when the camera ends up closer than about 0.5 m.
- In Fortnite against your own builds, the camera pulls in hard and players often see "through" walls. Player-built pieces probably use camera-ignore or special collision rules. That is unsourced.

### Gaps
- I found no source for Fortnite's actual camera lag or probe size. Community experience is that Fortnite's camera is rigid, which matches Lyra, but I found no measurement.

---

## 6. Freelook

### Takeaway
I found no evidence of an on-foot freelook bind in Fortnite BR. The on-foot camera always drives aim and facing. Free orbiting exists in contexts where heading is decoupled: vehicles, skydiving/gliding, and spectating. That last point is general knowledge and not sourced here.

### Cited Findings
- No source found. UEFN exposes camera and control devices separately (for example "Third Person Controls"), which shows Epic decouples control from camera in creator modes. — [Epic UEFN devices](https://dev.epicgames.com/documentation/en-us/fortnite/gameplay-camera-and-control-devices-in-unreal-editor-for-fortnite)

### Inferences
- **ESTIMATED.** Do not implement on-foot freelook to match Fortnite. In vehicles and gliding, let the camera orbit and steer the vehicle towards the camera's yaw.

### Gaps
- No authoritative statement on freelook bindings was found.

---

## 7. Sensitivity model (mouse and controller)

### Takeaway
- Mouse yaw is **0.005555° per count per 1% of sensitivity**, i.e. 0.5555°/count at 100%. That makes `cm/360 = 360 / (0.005555 × sens% × DPI) × 2.54`; at 800 DPI and 5% that is about **41 cm/360**.
- cm/360 does not change with FOV.
- Targeting and Scope sensitivities are percentage multipliers on top of X/Y.
- Lyra's equivalents: mouse X/Y 1.0, a 0.5 targeting multiplier, gamepad presets from 0.5× to 2.5×, and 0.25 stick deadzones.

### Cited Findings
- "Fortnite writes sensitivity as a percentage and turns the view 0.005555° per count for each percent; the turn grows in a straight line with the setting." SteamDB's converter shows 5% giving about 40.8 cm/360. — [SteamDB Fortnite sens converter](https://steamdb.com/en/tools/sens-converter/fortnite) (MEASURED or calculator)
- Another converter cites a yaw of 0.5515° at 100%, a 0.7% difference. One calculator states 5% at 800 DPI gives 41.2 cm. — [West Games converter](https://west-games.com/fortnite-sensitivity-converter/) via search snippet; [mouse-sensitivity.com](https://www.mouse-sensitivity.com/n/fortnite/) (403). Treat 0.5555 as the consensus value and 0.5515 as an outlier.
- Changing the calculator FOV between horizontal and vertical 80 does not affect cm/360. — mouse-sensitivity.com forum snippet ([thread](https://mouse-sensitivity.com/forums/topic/744-fortnite))
- Pro median eDPI is about 55 (for example 800 DPI at 6.9%), across 87 pros. — [SteamDB](https://steamdb.com/en/tools/sens-converter/fortnite); typical pro X/Y is 6–10% at 800 DPI with targeting and scope at 30–60%. — [setup.gg](https://www.setup.gg/game/fortnite/best-sensitivity/); [Dot Esports](https://dotesports.com/fortnite/news/best-mouse-sensitivity-settings-for-fortnite) (community)
- Controller "Build Mode Sensitivity Multiplier": **default 1×, min 0.1×, max 5×** (Sept 2019 patch notes). — Epic patch notes, cited via search ([Fortnite news](https://www.fortnite.com/news/aim-high-test-your-skills-in-the-combine)) (OFFICIAL, 2019, may be dated)
- Fortnite controller "Advanced Options" expose these settings. They are visible only when "Use Advanced Options" is ON. Community-recommended (not default) values include 41/41 look speed, 14% ADS horizontal and 0.00 ramp time.
  - Look Horizontal/Vertical Speed
  - Turning Horizontal/Vertical Boost
  - Turning Boost Ramp Time
  - Instant Boost When Building
  - ADS Look Horizontal/Vertical Speed
  - ADS Turning boosts
  - Source: [esports.gg controller guide](https://esports.gg/guides/fortnite/best-fortnite-controller-settings/); [ProSettings](https://prosettings.net/guides/fortnite-controller-settings/) (community)
- Lyra mouse and gamepad defaults (LYRA):
  - `MouseSensitivityX = 1.0`, `MouseSensitivityY = 1.0`, `TargetingMultiplier = 0.5`
  - Invert flags false
  - Gamepad look and targeting presets default to `Normal`
  - Source: [LyraSettingsShared.h](https://github.com/readyplayerme/Lyra-Sample/blob/main/Source/LyraGame/Settings/LyraSettingsShared.h)
- Lyra gamepad preset table (LYRA): Slow 0.5, Slow+ 0.75, Slow++ 0.9, Normal 1.0, Normal+ 1.1, Normal++ 1.25, Fast 1.5, Fast+ 1.75, Fast++ 2.0, Insane 2.5. The targeting preset is used instead of the look preset while ADS. — [LyraAimSensitivityData.cpp](https://github.com/readyplayerme/Lyra-Sample/blob/main/Source/LyraGame/Input/LyraAimSensitivityData.cpp); [LyraInputModifiers.cpp](https://github.com/readyplayerme/Lyra-Sample/blob/main/Source/LyraGame/Input/LyraInputModifiers.cpp)
- Lyra stick inner deadzones: left 0.25 and right 0.25, set by CVars. — [LyraSettingsShared.cpp](https://github.com/readyplayerme/Lyra-Sample/blob/main/Source/LyraGame/Settings/LyraSettingsShared.cpp) (LYRA)

### Inferences
- **Three.js mouse model:** apply the following on each pointer-lock movement event.

  ```
  yawDeg   -= movementX * 0.005555 * sensX%   * (ads ? targeting%/100 : 1) * (scoped ? scope%/100 : 1)
  pitchDeg -= movementY * 0.005555 * sensY%   * (same multipliers)
  ```

  Clamp pitch to ±89°.
  - Browser `movementX` is in raw-ish OS counts, so the absolute cm/360 depends on the OS pointer speed setting. It is about 1:1 on Windows at 6/11 with acceleration off; **ESTIMATED**.
  - A reasonable default is about 8% X/Y with 50% targeting and scope.
- **Controller (ESTIMATED):**
  - Rotation rate = `maxDegPerSec × curve(stick) × preset`, with an exponential or linear look curve and a radial deadzone of about 0.1–0.25.
  - Optional "turning boost": when the stick has been held past about 0.9 for a ramp delay, ramp the extra yaw rate in over the ramp time.

### Gaps
- I could not verify Fortnite's **default** values for: mouse X/Y %, Targeting %, Scope %, controller Look Sensitivity, look and ADS speeds, turning boost, ramp-up time and delay, deadzones, or look-curve shapes (Linear versus Exponential).
  - Snippets conflict: one claims 75% X/Y by default.
  - The 45%/32% look-speed figures in the brief were not confirmed by any source found.
  - Epic's settings pages returned 403.
- I found no official statement of the 0.5555 yaw constant from Epic. It is derived by calculator sites.
- Older Fortnite builds showed mouse sensitivity as a decimal (e.g. 0.06) before switching to a percentage. I could not source the exact mapping or the change date.
