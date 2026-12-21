# Fortnite / Lyra third-person character animation and movement networking

Confidence labels used below:
- **[OFFICIAL]**: Epic docs or engine/Lyra source code on Epic's GitHub.
- **[LYRA-PORT]**: Read from `leejeonghun/LyraLocomotionCpp`, a third-party C++ transcription of Lyra's `ABP_Mannequin_Base` / `ABP_ItemAnimLayersBase` Blueprint logic. The Lyra AnimBP itself is a binary `.uasset`, so nobody can grep it directly. Every number in this port matched what I recalled of Lyra before fetching it, so I treat it as reliable but not first-party.
- **[ESTIMATE]**: My own inference.

Source code inspected:
- https://github.com/leejeonghun/LyraLocomotionCpp (`Source/LyraLocomotion/LLAnimInstance.h/.cpp`)
- https://github.com/UnrealEngine/UnrealEngine/blob/release/Samples/Games/Lyra/Source/LyraGame/Character/LyraCharacter.cpp (needs Epic GitHub org access)
- https://github.com/UnrealEngine/UnrealEngine/blob/release/Engine/Source/Runtime/Engine/Private/Components/CharacterMovementComponent.cpp
- https://github.com/UnrealEngine/UnrealEngine/blob/release/Engine/Config/BaseGame.ini

---

## 1. Lyra locomotion AnimBP: state machine, cardinal directions, distance matching, warping, turn-in-place, aim offset, lean, layers

### Takeaway
Lyra's locomotion is not a blendspace. It is a state machine (Idle / Start / Cycle / Stop / Pivot / Jump-Fall-Land, plus a nested turn-in-place machine inside Idle) that picks one of four cardinal clips (F/B/L/R) per state, using a hysteresis dead zone of 10° that doubles when you are already going forward or backward. Starts, stops, pivots and lands are driven by distance matching against a baked `Distance` curve. Cycles are driven by playrate-to-speed (clamped 0.8–1.2) plus stride warping. Orientation warping bends the lower body to cover off-cardinal angles. The actor always follows controller yaw. A `RootYawOffset` counter-rotates the root bone while idle to keep the feet planted, and a turn animation fires when that offset grows too large.

### Cited Findings

**State machine and per-state hooks**
- The base LocomotionSM contains Idle, Start, Cycle, Stop, Pivot and jump states (Jump → Fall → Land → Cycle/Idle), with State Aliases for transitions. Per-state logic runs in Anim Node Functions (On Initial Update / On Become Relevant / On Update), and Property Access reads game data thread-safely. [OFFICIAL] — [Animation in Lyra](https://dev.epicgames.com/documentation/en-us/unreal-engine/animation-in-lyra-sample-game-in-unreal-engine)
- Per-frame inputs gathered on the game thread: actor location and rotation, velocity, `CMC.GetCurrentAcceleration()` (the input intent, not the measured accel), `GetLastUpdateVelocity`, braking and friction params, `IsMovingOnGround`, `bIsJumping = Falling && Vz>0`, `bIsFalling = Falling && Vz<=0`, `TimeToJumpApex = -Vz/GravityZ`, `GroundDistance` (line trace down from the capsule, minus capsule half-height; 0 when walking). [LYRA-PORT] — [LLAnimInstance.cpp](https://github.com/leejeonghun/LyraLocomotionCpp)
- `DisplacementSpeed` = 2D distance actually moved this frame ÷ dt. This value, not velocity, drives cycle playrate and distance matching, which makes the animation robust to corrections and teleports. [LYRA-PORT] — [LLAnimInstance.cpp](https://github.com/leejeonghun/LyraLocomotionCpp)
- Transition predicates (names from Lyra):
  - `bHasVelocity` / `bHasAcceleration`: nonzero squared 2D length.
  - `ShouldDistanceMatchStop()`: `bHasVelocity && !bHasAcceleration`.
  - `IsMovingPerpendicularToInitialPivot()`: the axis of the cardinal direction changed between F/B and L/R. Used to exit a pivot.
  - `LastPivotTime`: set to 0.2 s on pivot entry and counted down. While it is above 0 the pivot clip can be re-selected, with an inertial blend, if the acceleration direction changes.
  
  [LYRA-PORT] — [LLAnimInstance.cpp](https://github.com/leejeonghun/LyraLocomotionCpp)
- Pivot detection uses acceleration opposing velocity: `dot(LocalVelocity2D, LocalAcceleration2D) < 0`. Pivot direction is a smoothed acceleration direction, `PivotDirection2D = normalize(lerp(prev, accelDir, 0.5))`. The pivot clip is chosen as the *opposite* cardinal of that direction. [LYRA-PORT] — [LLAnimInstance.cpp](https://github.com/leejeonghun/LyraLocomotionCpp)

**Cardinal direction selection (exact algorithm)** [LYRA-PORT] — [LLAnimInstance.cpp](https://github.com/leejeonghun/LyraLocomotionCpp)
```
angle = CalculateDirection(velocity2D, actorRotation)   // -180..180, + = right
DeadZone = 10°
fwdDZ = bwdDZ = DeadZone
if (wasMovingLastFrame) { if cur==F: fwdDZ*=2;  if cur==B: bwdDZ*=2 }
if |angle| <= 45 + fwdDZ        -> Forward
elif |angle| >= 135 - bwdDZ     -> Backward
elif angle > 0                  -> Right
else                            -> Left
```
- Lyra computes two variants:
  - `LocalVelocityDirection` uses `angle - RootYawOffset`. It is used for picking start and stop clips, so they match where the feet point.
  - `LocalVelocityDirectionNoOffset` is used for cycle clips.
- The F/B bias means:
  - Fresh selection: Forward covers ±55° and Backward covers |a| ≥ 125°.
  - Once committed, Forward holds to ±65° and Backward to ≥ 115°.
  - Left and right therefore get the narrower bands.

**Distance matching / playrate** [LYRA-PORT] — [LLAnimInstance.cpp](https://github.com/leejeonghun/LyraLocomotionCpp)
- Clips carry a baked `Distance` curve, the root-motion distance to or from the key event (generated by Epic's Distance Curve modifier). Jump clips carry `GroundDistance`.
- **Start:**
  - On entry, set the sequence to the cardinal start clip and set time to 0.
  - Each frame, advance time so that curve distance advances by `DisplacementSinceLastUpdate` (`AdvanceTimeByDistanceMatching`).
  - Playrate clamp is `[lerp(0.2, 0.6, StrideWarpingStartAlpha), 5.0]`.
  - `StrideWarpingStartAlpha = mapClamped(t - 0.15, [0, 0.2] → [0, 1])`, where t = clip time. Stride warping therefore fades in from 0.15 s to 0.35 s into the start.
- **Cycle:**
  - Sequence player picks the cardinal jog clip with an inertial blend.
  - `SetPlayrateToMatchSpeed(DisplacementSpeed)` with clamp **[0.8, 1.2]**. Stride warping covers the rest of the speed mismatch.
  - `StrideWarpingCycleAlpha` interpolates (rate 10/s) to 1.0, or to 0.5 when running into a wall.
- **Stop:**
  - Predicted stop distance = `PredictGroundMovementStopLocation(LastUpdateVelocity, bUseSeparateBrakingFriction, BrakingFriction, GroundFriction, BrakingFrictionFactor, BrakingDecelerationWalking).Size2D()`.
  - Each frame the evaluator is set to the time where `Distance` curve == −remaining distance (`DistanceMatchToTarget`).
  - Once velocity is 0 (or the predicted distance is 0), the clip simply plays out (`AdvanceTime`).
- **Pivot:**
  - While accel opposes velocity, distance-match to `PredictGroundMovementPivotLocation(accel, lastVel, GroundFriction)`.
  - After the turnaround, advance by displacement with clamp `[lerp(0.2, 0.6, alpha), 5.0]`. Alpha uses the same 0.15 s offset and 0.2 s blend-in, measured from the moment velocity reversed.
- **Land:** distance-match `GroundDistance` on the fall-land clip. `LandRecoveryAlpha` (an additive land recovery) = `mapClamped(TimeFalling, [0, 0.4] → [0.1, 1.0])`.
- Epic's own framing: too much distance matching gives very high playrates, and too much stride warping stretches the pose, so Lyra mixes the two. Starts begin with distance matching and blend toward stride warping as they approach Jog. [OFFICIAL] — [Animation in Lyra](https://dev.epicgames.com/documentation/en-us/unreal-engine/animation-in-lyra-sample-game-in-unreal-engine)

**Stride warping / orientation warping (Animation Warping plugin)**
- Stride warping scales the foot IK targets along the movement direction:
  - Stride Scale 1 = default warping, 0.5 halves the effective stride, 2 doubles it.
  - It has a Min Locomotion Speed Threshold below which it does not apply.
  
  [OFFICIAL] — [AnimNode_StrideWarping Python API](https://dev.epicgames.com/documentation/en-us/unreal-engine/python-api/class/AnimNode_StrideWarping); [Pose Warping docs](https://dev.epicgames.com/documentation/unreal-engine/pose-warping-in-unreal-engine)
- Lyra has only 4 cardinal strafe sets. Orientation warping rotates the lower body (root and IK feet) toward the actual velocity angle so 4 clips cover 360°, with the spine counter-rotating so the upper body keeps aiming. [OFFICIAL] — [Animation in Lyra](https://dev.epicgames.com/documentation/en-us/unreal-engine/animation-in-lyra-sample-game-in-unreal-engine)

**Turn-in-place and Root Yaw Offset**
- The actor follows controller yaw (`bUseControllerRotationYaw = true`). A Rotate Root Bone node counters that rotation by `RootYawOffset`.
- Modes, requested per state each frame (the default is reset to BlendOut every frame, so a state must keep requesting):
  - **Accumulate**: Idle and Stop. Fully counters actor yaw.
  - **Hold**: Start. Freezes the offset.
  - **BlendOut**: Cycle and everything else. Springs back to 0.
  
  [OFFICIAL] — [Animation in Lyra](https://dev.epicgames.com/documentation/en-us/unreal-engine/animation-in-lyra-sample-game-in-unreal-engine)
- Exact update, from [LYRA-PORT] — [LLAnimInstance.cpp](https://github.com/leejeonghun/LyraLocomotionCpp):
  - **Accumulate:** `RootYawOffset = clamp(normalize(RootYawOffset - actorYawDelta), -120, +100)`. Lyra's clamp is asymmetric, `RootYawOffsetAngleClamp = (-120, 100)`. My recollection, not verified, is that the crouch value is about (-90, 80).
  - **BlendOut:** critically damped spring to 0, `FloatSpringInterp(stiffness=80, criticalDampingFactor=1, mass=1, targetVelocityAmount=0.5)`.
- Turn clips are processed with Epic's TurnYaw anim modifier. It bakes the curves `RemainingTurnYaw` (degrees of yaw the clip still has to rotate) and `TurnYawWeight` (1 while the turn is active). The source animation needs root motion. [OFFICIAL] — [Animation in Lyra](https://dev.epicgames.com/documentation/en-us/unreal-engine/animation-in-lyra-sample-game-in-unreal-engine)
- `ProcessTurnYawCurve` [LYRA-PORT]:
  - `curveVal = RemainingTurnYaw / TurnYawWeight`.
  - If the previous value was nonzero, `RootYawOffset -= (curveVal - prevCurveVal)`.
  - The animation's rotation thus consumes the offset frame by frame.
- Turn-in-place sub-states [LYRA-PORT]:
  - **TurnInPlaceRotation** is entered from Idle. Direction is `-sign(RootYawOffset)`. Left and right turn clips are evaluated with explicit time.
  - **TurnInPlaceRecovery** plays the remainder of the clip as a sequence player. It can re-enter Rotation if the offset grows again, which gives continuous turning.
  
  [LYRA-PORT] — [LLAnimInstance.cpp](https://github.com/leejeonghun/LyraLocomotionCpp); [community breakdown (CN)](https://ycyofmine.github.io/posts/LyraStartGame03)
- Turn clip sets and entry transitions are configured per weapon ("Anim Set – Turn In Place Transitions"), and selection runs in the base Linked Anim Layer's Idle state machine. [OFFICIAL] — [Animation in Lyra](https://dev.epicgames.com/documentation/en-us/unreal-engine/animation-in-lyra-sample-game-in-unreal-engine)
- Epic's guide to adapting Lyra suggests widening the RootYawOffset clamp to about ±179° for some uses, and notes that a separate 180° start is then needed. [OFFICIAL] — [Adapting Lyra animation to your UE5 game](https://www.unrealengine.com/tech-blog/adapting-lyra-animation-to-your-ue5-game) (from search snippet; the page returned 403 when fetched)
- In the Game Animation Sample (motion matching), turn-in-place triggers when the root-to-capsule angle exceeds **50°** while aiming. [OFFICIAL] — [Game Animation Sample docs](https://dev.epicgames.com/documentation/en-us/unreal-engine/game-animation-sample-project-in-unreal-engine)

**Aim offset**
- `RootYawOffset` feeds the aim offset in the FullBody_Aiming layer, so the upper body keeps pointing at the camera while the feet stay planted. [OFFICIAL] — [Animation in Lyra](https://dev.epicgames.com/documentation/en-us/unreal-engine/animation-in-lyra-sample-game-in-unreal-engine)
- In the Game Animation Sample, aim offset value = control rotation − root bone rotation. It is enabled only in strafe mode when aligned within a threshold, and resets via dead blending to avoid pops. [OFFICIAL] — [GASP docs](https://dev.epicgames.com/documentation/en-us/unreal-engine/game-animation-sample-project-in-unreal-engine)

**Additive lean**
- `AdditiveLeanAngle = actorYawRate(deg/s) * 0.0375`, which feeds a lean additive or blendspace. For example, a 360°/s turn gives about 13.5. [LYRA-PORT] — [LLAnimInstance.cpp](https://github.com/leejeonghun/LyraLocomotionCpp)
- The Game Animation Sample instead leans on relative acceleration, normalised to −1…1 (−1 = max braking decel, +1 = max accel) and scaled by speed. [OFFICIAL] — [GASP docs](https://dev.epicgames.com/documentation/en-us/unreal-engine/game-animation-sample-project-in-unreal-engine)

**Linked anim layers and upper/lower body layering**
- The interface `ALI_ItemAnimLayers` defines overridable layers (locomotion states, FullBody_Aiming, skeletal controls, and so on).
- `ABP_ItemAnimLayersBase` holds the shared logic. Each weapon is a child Blueprint that only swaps anim set variables (for example `ABP_PistolAnimLayers`). The equipped weapon calls Link Anim Class Layers.
- Layers read the main AnimBP's data through `GetMainAnimBPThreadSafe` plus Property Access instead of recomputing it.
- Directional start selection happens in On Become Relevant.
- A Layered Blend per Bone node with Blend Masks splits upper body actions (fire, reload montages) from full-body locomotion.

[OFFICIAL] — [Animation in Lyra](https://dev.epicgames.com/documentation/en-us/unreal-engine/animation-in-lyra-sample-game-in-unreal-engine)

**Idle breaks** [LYRA-PORT] — [LLAnimInstance.cpp](https://github.com/leejeonghun/LyraLocomotionCpp)
- Delay = `(int(|x + y|) % 10) + 6` seconds, so 6–15 s, pseudo-random by world position.
- The timer counts down only when no montage is playing and there is no velocity.
- Breaks play round-robin.

**Lyra character movement settings** [OFFICIAL] — [LyraCharacter.cpp](https://github.com/UnrealEngine/UnrealEngine/blob/release/Samples/Games/Lyra/Source/LyraGame/Character/LyraCharacter.cpp)
- `MaxAcceleration=2400`, `GroundFriction=8`, `BrakingFriction=6`, `BrakingFrictionFactor=1`, `BrakingDecelerationWalking=1400`, `GravityScale=1`.
- `bOrientRotationToMovement=false`, `bUseControllerDesiredRotation=false`, `bUseControllerRotationYaw=true`, `RotationRate yaw=720`.
- `CrouchedHalfHeight=65`, `CrouchedEyeHeight=50`.
- The engine default is `MaxWalkSpeed=600`, with `MaxWalkSpeedCrouched` defaulting to half of `MaxWalkSpeed` (300). [OFFICIAL] — [CharacterMovementComponent.cpp](https://github.com/UnrealEngine/UnrealEngine/blob/release/Engine/Source/Runtime/Engine/Private/Components/CharacterMovementComponent.cpp)
- The port uses `MaxWalkSpeed=600`, `MaxAcceleration=1200`, `JumpZVelocity=500`, `AirControl=0.4`, capsule 42×92. [LYRA-PORT]

### Inferences
- [ESTIMATE] Lyra's jog clips are authored near 600 uu/s (6 m/s), and the 0.8–1.2 playrate clamp covers about 480–720 uu/s before stride warping takes over. I could not see the clip root-motion speeds, so this is unconfirmed.
- Three.js mapping:
  - Bake a per-clip "distance along root" array offline. Ensure the clips have root motion, or compute distance from the hips/root track.
  - At runtime, binary-search the clip time whose distance equals the target. Use that for stops and pivots (set time directly) and for starts (advance time by the actual displacement, clamping the implied playrate to [0.2→0.6, 5]).
  - For cycles, use `timeScale = clamp(speed/clipSpeed, 0.8, 1.2)`. Stride warping can be approximated by scaling the foot-IK target offset from the pelvis along the velocity by `speed/(clipSpeed*timeScale)`.
  - Orientation warping can be approximated by rotating the hips/root by (velocityAngle − cardinalAngle), capped at about ±45° because of the dead zones, and counter-rotating spine bones across 2–3 bones.
- Root yaw offset in Three.js: keep a `rootYawOffset` float. While idle, subtract the actor's yaw delta each frame and apply it as a rotation of the skinned mesh's root or hips relative to the capsule. When |offset| exceeds the trigger, play a turn clip and consume the offset using a baked "remaining yaw" curve (or a linear approximation over the clip). During cycles, spring it to 0.

### Gaps
- The exact Idle → TurnInPlace trigger angle in Lyra was not found in a fetchable source. GASP uses 50° (official). Forum users report Lyra turns failing to trigger when the offset does not pass 90°, which suggests a threshold of about 90° in at least some setups ([forum](https://forums.unrealengine.com/t/turn-in-place-not-consistant/1256293), search-snippet only). Treat it as roughly 50–90°, uncertain.
- No source for Lyra aim offset pitch/yaw ranges or the Layered Blend per Bone start bone (spine_01 versus spine_02). In my unverified recollection Lyra uses blend masks rather than a single-bone branch filter.
- The Stop → Idle, Start → Cycle and Cycle → Stop transition rules (time remaining, speed thresholds, and so on) live in the binary graph and were not recovered.

---

## 2. Fortnite Chapter 5 (Dec 2023) overhaul and motion matching

### Takeaway
Fortnite Battle Royale moved to motion matching plus procedural layering at Chapter 5 launch (early December 2023), after about a year of development. Epic says the system shipped on all platforms for all ~100 characters plus NPCs, and that experience is why Motion Matching became Production-Ready in UE 5.4 (April 2024). The launch drew complaints that movement felt slower, and Epic adjusted speeds in follow-up updates in December 2023.

### Cited Findings
- Chapter 5 uses Motion Matching ("Unreal Engine's animation pose selection system") with procedural layering. Players saw smoother walk-to-run transitions, better direction changes and better weapon handling. The PS5, Xbox Series and PC builds also got physics-based animation. Colin Friday is credited as Animation Production Lead, and the work took about a year. — [80.lv, 4 Dec 2023](https://80.lv/articles/enjoy-improved-animations-in-fortnite-chapter-5)
- UE 5.4 announcement: Motion Matching moved from Experimental to Production-Ready. It "was tested in Fortnite Battle Royale and shipped on all platforms, running on all 100 characters plus NPCs." — [UE 5.4 is now available (search snippet; the page returned 403 when fetched)](https://www.unrealengine.com/en-US/blog/unreal-engine-5-4-is-now-available); corroborated by [Creative Bloq](https://creativebloq.com/news/unreal-engine-5-4-released) ("tested in Fortnite for select users")
- GDC 2024 "Unreal Engine 5.4: Animation Deep Dive" includes "how we reinvented Fortnite Battle Royale's locomotion with Motion Matching" and "the transition to Motion Matching on a live title". — [UE forums, 22 Apr 2024](https://forums.unrealengine.com/t/talks-and-demos-unreal-engine-5-4-animation-deep-dive-gdc-2024/1815528)
- Player backlash: walking, crouching and strafing were noticeably slower at launch, while sprint was mostly unchanged. A later update made running and crouching faster. — [Attack of the Fanboy](https://attackofthefanboy.com/news/fortnites-controversial-new-movement-is-here-to-stay-but-epic-is-listening/); [DBLTap](https://dbltap.com/posts/new-fortnite-movement-update-fixes-animations-in-chapter-5-01hj19q3hv9h); [PC Gamer](https://www.pcgamer.com/fortnite-now-lets-you-assassinate-peter-griffin-and-steal-his-powers-but-players-are-miffed-about-new-running-animations)
- Epic's public reference for this style of locomotion is the Game Animation Sample Project (motion-matched, mocap-based, 500+ free animations):
  - Chooser (`CHT_PoseSearchDatabases`) picks pose-search databases by state.
  - Pose History.
  - Steering toward the predicted trajectory's future facing, enabled only when moving or airborne.
  - Orientation warping inside the Motion Matching blend stack.
  - An experimental Offset Root Bone that lets the mesh deviate from the capsule and interpolate back.
  - Pivots at 45° in strafe mode.
  - Traversal and mantle via `JustTraversed`.
  - Light versus heavy landings by land speed.
  
  — [GASP docs](https://dev.epicgames.com/documentation/en-us/unreal-engine/game-animation-sample-project-in-unreal-engine); [Epic blog: Game Animation Sample](https://www.unrealengine.com/blog/game-animation-sample?lang=en)

### Inferences
- [ESTIMATE] Fortnite's motion matching likely still sits on a capsule-driven movement component, with animation following the capsule through steering and offset-root rather than root motion driving movement. This is how GASP works, and it is consistent with Fortnite's server-authoritative CMC networking. I did not find an Epic statement confirming it for Fortnite specifically.
- For a browser game, motion matching is costly to author and run. A Lyra-style state machine with distance matching and warping is the practical approximation. Pre-Chapter-5 Fortnite and Lyra are architecturally similar.

### Gaps
- No Epic technical write-up on Fortnite's Chapter 5 implementation was found (database sizes, schema channels, how motion matching interacts with weapons and simulated proxies). The GDC 2024 talk content was not available as text.
- Mantling and sprint were added to Fortnite in Chapter 4 (2023), not Chapter 5. That is my recollection and was not sourced in this pass.
- Exact Fortnite movement speeds before and after Chapter 5 were not found.
- The fix dates conflict. The search summary cited "Dec 2" and "Dec 19" updates, but Chapter 5 launched on 3 Dec 2023, so "Dec 2" is probably wrong. Treat the dates as approximate.

---

## 3. Character rotation model (strafe versus orient-to-movement)

### Takeaway
Lyra (and Fortnite while aiming or holding a weapon) uses a controller-yaw-driven body: the capsule always faces camera yaw. Moving sideways or backward plays 4-way cardinal strafe clips plus orientation warping, never turning the body. When idle, the mesh is decoupled through RootYawOffset with turn-in-place. While moving, the offset springs to 0 so the body faces the camera.

### Cited Findings
- Lyra sets `bUseControllerRotationYaw=true`, `bOrientRotationToMovement=false` and `bUseControllerDesiredRotation=false`. [OFFICIAL] — [LyraCharacter.cpp](https://github.com/UnrealEngine/UnrealEngine/blob/release/Samples/Games/Lyra/Source/LyraGame/Character/LyraCharacter.cpp)
- "The character actor follows controller yaw. A Rotate Root Bone node counters the rotation, and the Root Yaw Offset holds the difference." There are four cardinal strafe sets, and orientation warping covers the angles between them. [OFFICIAL] — [Animation in Lyra](https://dev.epicgames.com/documentation/en-us/unreal-engine/animation-in-lyra-sample-game-in-unreal-engine)
- GASP supports both Strafe and Orient-to-Movement rotation modes. Pivots are needed only in strafe mode (at 45°). [OFFICIAL] — [GASP docs](https://dev.epicgames.com/documentation/en-us/unreal-engine/game-animation-sample-project-in-unreal-engine)

### Inferences
- [ESTIMATE] Fortnite sprint (Chapter 4+) visibly switches to orient-to-movement (the body faces the run direction and the weapon is lowered), while walking or jogging with a weapon is strafe. This is observed behaviour, not sourced.

### Gaps
- No official statement on Fortnite's exact rotation-mode switching rules.

---

## 4. Hit reactions, death, DBNO

### Takeaway
No reliable primary sources were found on Fortnite's hit-reaction or DBNO animation architecture.

### Cited Findings
- Lyra's upper-body actions are montages layered via Layered Blend per Bone and slots. Montages support Blend Profiles and Inertialization, though in 5.0 not both at once. [OFFICIAL] — [Animation in Lyra](https://dev.epicgames.com/documentation/en-us/unreal-engine/animation-in-lyra-sample-game-in-unreal-engine)
- On death, Lyra calls `StopMovementImmediately()` and `DisableMovement()` on the movement component. [OFFICIAL] — [LyraCharacter.cpp](https://github.com/UnrealEngine/UnrealEngine/blob/release/Samples/Games/Lyra/Source/LyraGame/Character/LyraCharacter.cpp)

### Inferences
- [ESTIMATE] Common practice is directional additive flinches: pick F/B/L/R by hit direction relative to the actor, play them in an additive upper-body slot at 0.3–0.5 weight, and keep them short (~0.3 s) so they never block movement. DBNO can be modelled as a separate movement mode with a reduced max speed and its own crawl locomotion set.

### Gaps
- Fortnite's flinch implementation, DBNO crawl speed and DBNO animation set were not found in any source this pass.

---

## 5. Networking: CMC prediction, reconciliation, simulated proxy smoothing, Fortnite rates

### Takeaway
UE's CharacterMovementComponent, which Lyra uses and Fortnite is built on, works as follows:
1. The owning client simulates each input frame locally, saves the move, and sends compact unreliable `ServerMove` RPCs (oldest unacknowledged move plus newest).
2. The server re-simulates and compares positions. Squared error above 3 uu² triggers `ClientAdjustPosition`. Corrections are rate-limited to one per 0.1 s, or 0.05 s when the error exceeds 15 uu.
3. The client rewinds to the corrected state and replays its unacknowledged saved moves.

Other players (simulated proxies) take the replicated location, rotation and velocity, extrapolate with `SimulateMovement`, and smooth only the visible mesh offset (exponential, 100 ms location and 50 ms rotation by default). Fortnite servers are widely reported to tick at about 30 Hz.

### Cited Findings
- Flow:
  - `PerformMovement` → `ReplicateMoveToServer` saves `FSavedMove_Character` into `SavedMoves`. Similar moves are combined, with `PendingMove` as the holding slot.
  - `CallServerMove` sends the oldest unACKed move plus the newest as an unreliable server RPC. Newer engines pack moves via `CallServerMovePacked`.
  - The server discards expired timestamps and computes dt from timestamps (`GetServerMoveDeltaTime`) to stop speedhacks.
  - The server sends `ClientAckGoodMove` or `ClientAdjustPosition`. The client applies corrections at the start of the next tick (`ClientUpdatePosition`) and replays saved moves.
  
  [OFFICIAL] — [Understanding Networked Movement in the CMC](https://dev.epicgames.com/documentation/en-us/unreal-engine/understanding-networked-movement-in-the-character-movement-component-for-unreal-engine)
- Simulated proxies use `FRepMovement`; `SimulatedTick` runs `SimulateMovement` then `SmoothClientPosition`. Epic's example is a 240 Hz render rate versus movement replicated "at only 30 Hz". [OFFICIAL] — [same doc](https://dev.epicgames.com/documentation/en-us/unreal-engine/understanding-networked-movement-in-the-character-movement-component-for-unreal-engine)
- Root motion from montages is recorded in saved moves. The server does not verify that the same montage plays on both sides, so gameplay must trigger montages on every machine. Root motion sources apply on autonomous proxies. [OFFICIAL] — [same doc](https://dev.epicgames.com/documentation/en-us/unreal-engine/understanding-networked-movement-in-the-character-movement-component-for-unreal-engine)
- CMC defaults [OFFICIAL] — [CharacterMovementComponent.cpp](https://github.com/UnrealEngine/UnrealEngine/blob/release/Engine/Source/Runtime/Engine/Private/Components/CharacterMovementComponent.cpp):
  - `NetworkSmoothingMode = Exponential` (Linear is used for replays).
  - `NetworkSimulatedSmoothLocationTime = 0.100`, `NetworkSimulatedSmoothRotationTime = 0.050`.
  - Listen server: 0.040 / 0.033.
  - `NetworkMaxSmoothUpdateDistance = 256` uu, `NetworkNoSmoothUpdateDistance = 384` uu (beyond this, snap).
  - `NetworkMinTimeBetweenClientAckGoodMoves = 0.10`, `NetworkMinTimeBetweenClientAdjustments = 0.10`, `…LargeCorrection = 0.05`, `NetworkLargeClientCorrectionDistance = 15`.
  - `MaxSimulationTimeStep = 0.05`, `MaxSimulationIterations = 8`.
  - `MaxDepenetrationWithPawnAsProxy = 2`, `NetProxyShrinkRadius/HalfHeight = 0.01`.
- `BaseGame.ini [GameNetworkManager]` [OFFICIAL] — [BaseGame.ini](https://github.com/UnrealEngine/UnrealEngine/blob/release/Engine/Config/BaseGame.ini):
  - `MAXPOSITIONERRORSQUARED=3.0` (about 1.73 uu, or 1.7 cm, of tolerated error).
  - `MAXCLIENTUPDATEINTERVAL=0.25`, `MaxMoveDeltaTime=0.125`, `MaxClientSmoothingDeltaTime=0.5`.
  - `ClientNetSendMoveDeltaTime=0.0166` (the client sends moves at up to about 60 Hz), `…Throttled=0.0222` (45 Hz, when net speed is ≤ 10000 or there are more than 10 players).
  - `ClientAuthorativePosition=false`, `ClientErrorUpdateRateLimit=0.0`, `MovementTimeDiscrepancy*` detection off by default.
- Lyra additions [OFFICIAL] — [LyraCharacter.cpp](https://github.com/UnrealEngine/UnrealEngine/blob/release/Samples/Games/Lyra/Source/LyraGame/Character/LyraCharacter.cpp):
  - **Compressed acceleration to simulated proxies:** `ReplicatedAcceleration` (COND_SimulatedOnly) is 3 bytes: XY angle quantised to 0–255, XY magnitude/MaxAccel to 0–255, Z/MaxAccel to −127..127. `ULyraCharacterMovementComponent::SimulateMovement` uses it so the proxy's AnimBP gets real acceleration (needed for start, stop and pivot detection, which otherwise read 0 on proxies).
  - **`FastSharedReplication`:** an unreliable multicast of `FSharedRepMovement` (location, rotation, velocity, movement mode, crouch, jump force, timestamp), sent only when the data has changed.
- Fortnite tick rate: about 30 Hz after Epic's 2018 netcode work (reported as nearly 4× the earlier rate), with the client update rate going from 50/s to 75/s. Battle(non)sense measured dips to about 20 Hz in the first minute of a match. These are community and press measurements, not Epic statements, and date from the late 2010s. — [GamingBolt](https://gamingbolt.com/epics-stunning-improvements-to-fortnite-netcode-continue-to-impress); [PCGamesN](https://www.pcgamesn.com/call-of-duty-black-ops-4/cod-black-ops-4-blackout-tick-rate); [PC Gamer](https://www.pcgamer.com/apex-legends-tick-rate/)

### Inferences
- Animation on proxies: the AnimBP reads velocity from actual displacement (`DisplacementSpeed`) and acceleration from replicated or derived data. It therefore runs identically on the owner and on proxies without replicating any animation state. Only gameplay events (fire, reload, emotes, hit reacts) need replicating, as montages or tags.
- Three.js approach:
  - Run a fixed-step capsule simulation, at 60 Hz for example. Tag each input with a sequence number and keep a ring buffer of unacknowledged inputs.
  - The server responds at its tick rate (20–30 Hz is fine) with the authoritative state and the last processed sequence. On error above about 2 cm, snap the capsule to the server state and replay pending inputs.
  - Hide the snap by smoothing the visual mesh offset exponentially, with τ about 0.1 s for location and 0.05 s for rotation. Teleport above about 3.84 m (384 uu).
  - For remote players, either extrapolate from the replicated velocity and acceleration with the same smoothing (UE style), or buffer-interpolate about 100 ms behind (Source style).
  - Drive their animation from rendered displacement, plus a quantised replicated acceleration for start, stop and pivot detection.
  - Keep movement capsule-driven (no root motion) so prediction is deterministic. Animation follows using distance matching and warping.

### Gaps
- Current (2024–2026) Fortnite server tick rate and net update frequency were not found. Whether Fortnite migrated from CMC to the newer Mover / Network Prediction plugin is unknown.
- Fortnite-specific correction thresholds and smoothing settings were not found.
