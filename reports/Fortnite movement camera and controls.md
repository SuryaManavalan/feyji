# Rebuild Fortnite's feel from Lyra's blueprint

Fortnite Battle Royale's third-person feel comes from a few simple rules held together by careful tuning. The character is a fast capsule, running at about **5.5 m/s** with weapon out and **6.5 m/s** sprinting with the weapon holstered, and its yaw always follows the camera. The camera is rigid, has no lag, and sits over the right shoulder; the crosshair is fixed at screen centre. Shots trace along the camera ray rather than from the muzzle, and bloom comes from a heat-driven spread cone that collapses to "first-shot accuracy" when the player stands still while aiming. Epic publishes almost none of Fortnite's own numbers. UEFN exposes every locomotion knob in cm/s but leaves each default as "Don't Override", and Fortnite's camera and aim code is closed. The most precise reference is Lyra, Epic's open UE5 sample shooter: its camera offset curves, ADS blend, collision probes, spread model, aim assist and locomotion AnimBP can be read from its source and decoded assets. Fortnite measurements from community stopwatch tests and wiki datamines then calibrate the speeds, damage and timings. The practical conclusion for a Three.js reimplementation is to port Lyra's systems as written, retune speeds to the measured Fortnite values, and approximate Fortnite's Chapter 5 motion-matched animation with Lyra's state machine plus distance matching. The parameters below are tagged by evidence class, and a list of in-game measurements closes the remaining gaps.

## A fast, camera-facing capsule with a stamina-gated sprint

Fortnite's movement model is a standard Unreal CharacterMovementComponent with Fortnite-specific speed tiers. Epic's Verse API defines `WalkSpeed` (minimum), `JogSpeed` (used "when the character is not running, such as when moving backward"), `RunSpeed` ("Forward movement is considered running by default"), and multipliers `BackwardSpeedModifier` and `SidewaysSpeedModifier` in the range 0–1 ([Epic Verse API](https://dev.epicgames.com/documentation/fortnite/verse-api/fortnitedotcom/characters/fort_locomotion_component)). Speed therefore depends on input direction *relative to facing*, which only makes sense if the body faces the camera while strafing and backpedalling. The UEFN Player Movement device adds **Shooting** and **Reloading Speed Multipliers**, a Tactical Sprint Speed Multiplier, Maximum Acceleration, Ground Friction and Braking Friction Factor. Every field defaults to "Don't Override", which resolves to a hidden "Current BR" preset ([Epic: Player Movement devices](https://dev.epicgames.com/documentation/en-us/fortnite/using-player-movement-devices)). The real numbers sit in that preset, and no public source has extracted them.

The measured absolute speeds agree across two independent sources. The Fortnite Wiki lists **running 5.48 m/s, crouch-running 4.18 m/s and sprinting 6.47 m/s** ([Fortnite Wiki: Movement](https://fortnite.fandom.com/wiki/Sprinting)). A 2026 timed traversal of 1,836 m reproduced the 5.48 and 6.47 m/s figures ([Pulse/Pocket Tactics](https://www.pulse.bot/gaming/news/for-science-i-raced-across-1836-metres-in-fortnite-at-half-of-usain-bolts-top-speed-885d064a-88cd-423b-9356-974ae7211add/)). Stopwatch methods carry roughly ±5–10% error, but the agreement makes these the best anchors available. Sprint holsters the held item ("The player will put away their weapon and run much faster"). It drains an Energy bar shown above the shield and ends when the bar empties. Jumping while sprinting gives extra height and distance ([Epic: Player movements](https://dev.epicgames.com/documentation/en-us/fortnite/player-movements-in-fortnite-creative)). Tactical sprint, mantling and stamina all arrived together in **v20.00 (Chapter 3 Season 2, March 2022)**. Sliding came earlier, in v19.00 ([Fortnite Wiki: Movement](https://fortnite.fandom.com/wiki/Sprinting)).

Recent history shows how sensitive players are to these numbers. Chapter 5 S1 (December 2023) slowed run and sprint, changed strafe and backpedal speeds, and made crouch slower but quieter ([GGRecon](https://www.ggrecon.com/guides/fortnite-movement-changes-chapter-5-season-1-explained/)). Within weeks, v28.01.01 raised running and crouching speed, reduced camera movement and altered the sprint-start view ([TechRadar](https://techradar.com/gaming/consoles-pc/fortnite-players-rejoice-running-speed-has-been-increased-in-the-latest-update)). v28.10 then restored Chapter 4 sprint speed and energy regen after a roughly 20% sprint nerf ([Charlie Intel](https://charlieintel.com/fortnite/fortnite-movement-nerfs-make-players-feel-like-theyre-running-in-mud-299890)). EarlyGame describes v28.10 as the nerf rather than the revert ([EarlyGame](https://earlygame.com/news/fortnite/sprinting-speed-nerfed-v28-10)). Charlie Intel's version fits the December timeline better. One datamine from before Chapter 5 put the tactical sprint multiplier at **×1.4 → ×1.3** ([DBLTAP](https://www.dbltap.com/posts/leak-tactical-sprint-nerfed-in-fortnite-chapter-5-01h9nt6s6dkp)). The measured sprint/run ratio is only 6.47/5.48 ≈ 1.18, so that multiplier applies to some other base, or the tiers have since been merged. The spec uses a two-tier model (run, sprint) with an optional burst tier and flags this for measurement.

The parkour layer is contextual and mostly bound to Jump. Mantling triggers automatically when the player jumps at a ledge too high to clear. It cancels a fall with zero damage if it happens before **50% of max fall damage** has accrued ([Epic: Player movements](https://dev.epicgames.com/documentation/en-us/fortnite/player-movements-in-fortnite-creative)). Hurdling vaults low obstacles; a datamine raised its **max floor height from 182 to 200 cm** and lengthened its forward push ([DBLTAP](https://www.dbltap.com/posts/leak-tactical-sprint-nerfed-in-fortnite-chapter-5-01h9nt6s6dkp)). Since v28.00 it "requires pressing Jump" ([Fortnite Wiki: Movement](https://fortnite.fandom.com/wiki/Sprinting)). Sliding starts when the player crouches while sprinting. On flat ground the slide holds normal running speed, on slopes it speeds up downhill, and it lasts "several seconds" or until the player sprints or jumps ([Epic: Player movements](https://dev.epicgames.com/documentation/en-us/fortnite/player-movements-in-fortnite-creative)). Wall kick, wall scramble and roll landing came in v33.00 (Chapter 6 S1); v35.00 removed wall kick and roll landing from BR ([Fortnite Wiki: Movement](https://fortnite.fandom.com/wiki/Sprinting)), though Creative still exposes them. Fall damage moved from height to a velocity formula ([Kotaku](https://kotaku.com/fortnite-just-made-a-massive-change-to-fall-damage-and-players-arent-sure-about-it-2000696079)). Since **v40.40 (May 2026)**, falls in non-ranked BR are no longer lethal. Instead they strip shields and leave the player on 1 HP; Ranked still applies lethal damage above about three stories ([Beebom](https://beebom.com/did-fortnite-remove-fall-damage/)).

Lyra provides the missing acceleration feel, since Fortnite's is unpublished. Lyra's character uses **MaxAcceleration 2400 cm/s², BrakingDecelerationWalking 1400, GroundFriction 8, BrakingFriction 6, BrakingFrictionFactor 1**, and `bUseControllerRotationYaw = true` with orient-to-movement off ([LyraCharacter.cpp](https://github.com/UnrealEngine/UnrealEngine/blob/release/Samples/Games/Lyra/Source/LyraGame/Character/LyraCharacter.cpp)). At 5.48 m/s that reaches full speed in about 0.23 s, which matches Fortnite's snappy on-foot response. The one rotation exception worth testing is sprint. With the weapon holstered, the body visibly appears to face the run direction, but no source confirms the rule.

## A rigid camera: pitch-driven offset curve, no lag, right shoulder only

The camera's main job is to keep the reticle steady. Lyra's third-person mode puts the pivot at eye height: capsule half-height 90 cm plus BaseEyeHeight 80 cm gives **170 cm above the feet**. It then adds an offset vector looked up from a curve by **view pitch** and rotated by the full view rotation ([LyraCameraMode_ThirdPerson.cpp](https://github.com/readyplayerme/Lyra-Sample/blob/main/Source/LyraGame/Camera/LyraCameraMode_ThirdPerson.cpp); [LyraCharacter.cpp](https://github.com/readyplayerme/Lyra-Sample/blob/main/Source/LyraGame/Character/LyraCharacter.cpp)). Decoded from the shipped `ThirdPersonOffsetCurve` asset, the curve is as follows. The back distance X runs through **−375 cm at −90° pitch, −325 at −40° and −250 at +89.6°** (cubic). The right offset Y is a constant **+60 cm**. The vertical offset Z is **+60 cm when looking straight down**, easing to **−10 cm at level and above** ([decoded Lyra camera assets](https://github.com/readyplayerme/Lyra-Sample/tree/main/Content/Characters/Cameras)). At level pitch the camera therefore sits about 3.0 m behind, 0.6 m right and 0.1 m below a 1.7 m pivot. Looking down pulls it back and up; looking up pulls it in. Crouching lowers the pivot by 30 cm (CrouchedEyeHeight 50 vs BaseEyeHeight 80), blended over **0.2 s** with an ease-in-out. Fortnite frames its character visibly tighter than 3 m, so keep the curve's shape and scale its distances down by eye to about 2–2.5 m at level.

The camera has **no position or rotation lag**. `UpdateView` writes the pivot and control rotation straight into the view each frame ([LyraCameraMode_ThirdPerson.cpp](https://github.com/readyplayerme/Lyra-Sample/blob/main/Source/LyraGame/Camera/LyraCameraMode_ThirdPerson.cpp)). Pitch is clamped to **±89°** ([LyraPlayerCameraManager.h](https://github.com/readyplayerme/Lyra-Sample/blob/main/Source/LyraGame/Camera/LyraPlayerCameraManager.h)). Collision runs a sphere sweep from a "safe point" inside the capsule, on the aim line, out to the desired camera position, plus predictive feeler rays. On a hit by the centre ray, the camera snaps in instantly. On a hit by a side feeler, it eases in over **0.1 s**. When the obstruction clears, it eases back out over **0.15 s**, with a **2 cm** push-out. Lyra's shipped blueprint narrows the main probe radius from the C++ default of 14 cm to **5 cm** ([LyraCameraMode_ThirdPerson.h](https://github.com/readyplayerme/Lyra-Sample/blob/main/Source/LyraGame/Camera/LyraCameraMode_ThirdPerson.h); [decoded CM_ThirdPerson](https://github.com/readyplayerme/Lyra-Sample/tree/main/Content/Characters/Cameras)). The feeler weights are dead code because of a known bug, so a port can skip them ([Unreal forums](https://forums.unrealengine.com/t/feeler-weights-seem-to-be-ignored-in-third-person-camera-avoidance-lyra/1336679)). Fortnite offers **no shoulder swap**, so the right-shoulder camera is a deliberate asymmetry that creates the "right-hand peek" advantage ([DBLTAP](https://www.dbltap.com/posts/6018415-fortnite-desperately-needs-an-option-to-shoulder-swap)). No source documents an on-foot freelook bind.

Field of view is a fixed **80°**, and the community treats it as horizontal ([mouse-sensitivity.com forum](https://mouse-sensitivity.com/forums/topic/744-fortnite)). Lyra's default is also 80 ([LyraPlayerCameraManager.h](https://github.com/readyplayerme/Lyra-Sample/blob/main/Source/LyraGame/Camera/LyraPlayerCameraManager.h)). Three.js's `fov` is vertical, so lock it at **≈50.5° vertical** (80° horizontal at 16:9) and let wider screens gain horizontal view. Epic long refused a general FOV slider ([PC Gamer](https://pcgamer.com/fortnite-fov-slider)). v28.10 added "FOV Minimum/Maximum" sliders that affect only the **sprint FOV widening** ([EarlyGame](https://earlygame.com/news/fortnite/new-fov-slider-limited-welcome-addition)), so sprint does widen the view; the defaults are unverified. ADS in Lyra is a second camera mode pushed onto a blend stack. It sets the offset to **(−75, +60, 0) cm**, the FOV to **70°**, and blends in over **0.22 s** using an ease-out curve with exponent 4. Returning to the default mode uses the base **0.5 s** blend ([decoded CM_ThirdPersonADS](https://github.com/readyplayerme/Lyra-Sample/tree/main/Plugins/GameFeatures/ShooterCore/Content/Camera); [LyraCameraMode.cpp](https://github.com/readyplayerme/Lyra-Sample/blob/main/Source/LyraGame/Camera/LyraCameraMode.cpp)). Fortnite's "targeting" zoom looks subtler than Lyra's large pull-in. Scoped weapons switch to a first-person scope overlay, which has its own sensitivity setting.

## Linear mouse yaw, camera-ray hits and screen-space aim assist

Fortnite's mouse model is linear and does not depend on FOV. Each count turns the view **0.005555° per percent of sensitivity**, so 5% at 800 DPI gives about **41 cm per 360°**. Targeting and Scope sensitivity multiply on top as percentages ([SteamDB sens converter](https://steamdb.com/en/tools/sens-converter/fortnite)). Across 87 pros the median eDPI is about **55** (e.g. 800 DPI × 6.9%), and pros commonly set targeting and scope at 30–60% ([SteamDB](https://steamdb.com/en/tools/sens-converter/fortnite); [setup.gg](https://www.setup.gg/game/fortnite/best-sensitivity/)). Fortnite's factory defaults for these settings could not be verified. Controllers have a richer advanced menu, added in v10.40 (September 2019). It covers separate look and ADS speeds per axis, turning boost with a ramp time, look dampening, a look input curve, and an Aim Assist Strength slider ([Fortnite Tracker](https://fortnitetracker.com/article/673/epic-adjusts-controller-sensitivity-and-aim-a/)). The Build Mode Sensitivity Multiplier defaults to **1× (range 0.1–5×)** ([Fortnite news](https://www.fortnite.com/news/aim-high-test-your-skills-in-the-combine)). Lyra's gamepad side provides sensitivity presets from 0.5× to 2.5×, **0.25 inner stick deadzones**, and a **0.5 targeting multiplier** for mouse ([LyraAimSensitivityData.cpp](https://github.com/readyplayerme/Lyra-Sample/blob/main/Source/LyraGame/Input/LyraAimSensitivityData.cpp); [LyraSettingsShared.h](https://github.com/readyplayerme/Lyra-Sample/blob/main/Source/LyraGame/Settings/LyraSettingsShared.h)).

Shooting follows the camera, not the gun. Lyra's fire ability traces along the camera ray. The trace starts at the point on that ray closest to the weapon, so it ignores anything between the camera and the player, and it runs to `MaxDamageRange = 25000` cm ([LyraGameplayAbility_RangedWeapon.cpp](https://github.com/mpursley/Lyra_Inventory/blob/main/Source/LyraGame/Weapons/LyraGameplayAbility_RangedWeapon.cpp)). Fortnite behaves the same way: players "shoot at any target they can see" with the camera over the right shoulder ([Sportskeeda](https://www.sportskeeda.com/esports/news-fortnite-how-shoot-without-getting-shot-back)). The 2018 "ghost peeking" exploit showed the trace origin sat about a foot above the visible barrel ([PCGamesN](https://www.pcgamesn.com/fortnite/fortnite-ghost-peeking-fix)). Ballistics have swung back and forth. Chapter 5 made most guns projectiles with drop ([esports.net](https://www.esports.net/news/fortnite/fortnite-hitscan-weapons/)). Chapter 6 S1 restored **hitscan for ARs, SMGs and shotguns**, while snipers, launchers and throwables stayed projectiles ([Dexerto](https://jamtest.dexerto.com/fortnite/fortnite-hitscan-weapons-return-chapter-6-player-rejoice-2995066); [Dignitas](https://dignitas.gg/articles/hitscan-vs-projectiles-in-fortnite)).

Bloom is a random cone that shrinks when the player aims, crouches or stands still, and grows with movement, airtime and sustained fire. Epic's 2018 "Shooting Test" defined first-shot accuracy as standing still, aiming down sights, with spread fully recovered ([Fortnite news](https://www.fortnite.com/news/shooting-test-1?lang=en-US)). Lyra implements exactly that model as a "heat" system. Each shot adds heat; a curve maps heat to spread angle; heat cools at a curve-defined rate after a recovery delay. Multipliers for aiming, standing still, crouching and jumping/falling scale the result. The aiming multiplier is weighted by the ADS camera blend. The standing-still multiplier fades out between **80 and 100 cm/s**, and every multiplier interpolates at rate 5. When spread and all multipliers sit at their minimum, the shot goes perfectly straight. Lyra samples the cone as `pow(rand, SpreadExponent) × halfAngle` at a random roll ([LyraRangedWeaponInstance.cpp](https://github.com/mpursley/Lyra_Inventory/blob/main/Source/LyraGame/Weapons/LyraRangedWeaponInstance.cpp)). No source gives Fortnite's own spread degrees, so the spec's AR values are starting estimates. Wiki data covers damage: the Chapter 6 Fury AR has a **1.5× headshot multiplier**, 22–26 damage by rarity, fire rate 7.45 and a 28-round magazine ([Fortnite Wiki: Fury AR](https://fortnite.fandom.com/wiki/Fury_Assault_Rifle)). Since v10.40 the crosshair turns red over an enemy within effective range ([Fortnite Tracker](https://fortnitetracker.com/article/673/epic-adjusts-controller-sensitivity-and-aim-a/)).

Aim assist has changed through three official stages. v7.40 throttled "snap-to" on repeated ADS presses ([v7.40 patch notes](https://www.fortnite.com/patch-notes/v7-40)). v10.40 rebuilt the system in screen space: strength depends on the target's distance from the reticle, several targets are weighted so a new one does not steal assist, and target snapping was removed ([Fortnite Tracker](https://fortnitetracker.com/article/673/epic-adjusts-controller-sensitivity-and-aim-a/)). v31.20 (September 2024) added "human-like" assist that models human reaction time to cut "superhuman stickiness"; developer Jibb Smart described it as a change toward realism rather than strength ([Dexerto](https://dexerto.com/fortnite/fortnite-dev-explains-v31-20s-aim-assist-nerfs-reveals-theres-more-to-come-2902192)). Lyra's `UAimAssistInputModifier` follows the post-v10.40 design and can be ported almost line for line. It uses inner and outer reticle boxes (20 and 80 units, projected at 30 m depth). Pull strength is 0.6/0.5 at hip and 0.7/0.4 in ADS, and slow (friction) uses the same values. Strength ramps in at 60/s and out at 4/s. It tracks up to 6 scored targets, applies only while a stick is outside its deadzone, and scales pull by strafe input when the look stick is idle ([AimAssistInputModifier.h](https://github.com/mpursley/Lyra_Inventory/blob/main/Plugins/GameFeatures/ShooterCore/Source/ShooterCoreRuntime/Public/Input/AimAssistInputModifier.h)). Feeding the pull term with target motion delayed by 150–250 ms approximates the v31.20 change.

## Melee: a weak, uniform pickaxe and a tap-versus-hold combo template

The pickaxe deals **20 damage to players** (raised from 10 in v6.30), cannot headshot, and swings at about **one hit per second**. It deals 50 damage to world objects and 75 to player builds, and every cosmetic pickaxe shares this profile ([Fortnite Wiki: Pickaxe](https://fortnite.fandom.com/wiki/Pickaxe_(Weapon))). Its distinctive mechanic is the **weak point**. After the first hit on a structure, a marker appears; hitting it with the crosshair doubles damage and moves the marker. Consecutive weak-point hits chain and play an ascending 8-note scale, and the marker disappears after a few seconds ([Fortnite Wiki: Weak Points](https://fortnite.fandom.com/wiki/Weak_Points)). Because the check depends on the crosshair, the pickaxe almost certainly hit-tests along the camera ray, as guns do. In Zero Build, holding the pickaxe grants infinite stamina, which makes the melee tool the travel item ([Fortnite Wiki: Zero Build](https://fortnite.fandom.com/wiki/Zero_Build)).

Fortnite's dedicated melee weapons share one input template. On Fire, a tap gives a single attack and holding auto-chains the full combo, ending in a heavier knockback finisher. The Typhoon Blade chains 7 slashes (28 each, final hit 50) ([Fortnite Wiki: Typhoon Blade](https://fortnite.fandom.com/wiki/Typhoon_Blade)). The Kneecapper chains 4 hits (30/35/20×2/55), with about 10 m of knockback on the finisher ([Fortnite Wiki: Kneecapper](https://fortnite.fandom.com/wiki/The_Kneecapper)). The Aim button triggers a special. The Kinetic Blade's dash has a **1 s wind-up**, deals 60 damage and holds **3 charges at 10 s each** ([Fortnite Wiki: Kinetic Blade](https://fortnite.fandom.com/wiki/Kinetic_Blade)). The Kneecapper's charged smash stores up to 2 charges. The Lightsaber block negates about 30 shots from the front, then goes on a 3 s cooldown ([Fortnite Wiki: Lightsaber](https://fortnite.fandom.com/wiki/Lightsaber)). Context changes the attack: in the air it becomes a plunge or air combo, and crouched it becomes an uppercut ([Fortnite Wiki: Sub-Zero's Kombat Kit](https://fortnite.fandom.com/wiki/Sub-Zero%27s_Kombat_Kit)). Full combo strings total 160–230 damage, roughly one full health-plus-shield bar. These patterns map directly onto the project's existing sword, spear and mace designs. No public source gives melee range, hit-frame timing or hitbox shape.

## Inputs: tap-versus-hold buttons and modal quickbars

The PC core bindings are consistent across every source: **WASD, Space jump (also mantle and hurdle), Left Shift sprint, Left Ctrl crouch (tap) and slide (hold while sprinting), LMB fire, RMB target, R reload/rotate, E interact, G edit, Q switch quickbar, M map, B emote, mouse wheel to cycle slots** ([Fortnite Wiki: Controls](https://fortnite.fandom.com/wiki/Controls); [OnlineGameCommands](https://www.onlinegamecommands.com/default-pc-fortnite-keyboard-keybinds/)). The build and harvest keys are disputed. Chapter 1 used F1–F5 for build pieces and 1 for the pickaxe, while 2025–26 guides list Z/X/C/V and weapons on 1–5 ([Keymap.io](https://keymap.io/controls/fortnite/)). Keyboard diagonal movement is limited to 45° by default ([Fortnite Wiki: Movement](https://fortnite.fandom.com/wiki/Sprinting)). The controller presets are Old School, Quick Builder, Combat Pro, Builder Pro and Custom; sources disagree on whether Old School or Builder Pro is the default ([GameWith](https://gamewith.net/fortnite/article/show/73); [Keymap.io](https://keymap.io/controls/fortnite/)). The shared controller core is **L3 sprint, A/Cross jump, RT/R2 fire, LT/L2 aim, RB/LB next/previous weapon, X/Square tap reload and hold interact, Y/Triangle harvesting tool, B/Circle tap build and hold edit**. Tap-versus-hold on single buttons is how Fortnite fits about 20 verbs on a pad, and it is the pattern worth copying.

## Animation: Lyra's state machine as a stand-in for Fortnite's motion matching

Fortnite moved BR locomotion to **motion matching with procedural layering at Chapter 5's launch** (December 2023), after about a year of work ([80.lv](https://80.lv/articles/enjoy-improved-animations-in-fortnite-chapter-5)). Epic says it shipped on all platforms for about 100 characters plus NPCs, and that this experience is why the feature became production-ready in UE 5.4 ([Unreal Engine blog](https://www.unrealengine.com/en-US/blog/unreal-engine-5-4-is-now-available)). No technical write-up of Fortnite's implementation is public. Motion matching is impractical to author in a browser, but Lyra's architecture is published and approximates the pre-Chapter-5 look closely. Lyra runs a state machine (Idle, Start, Cycle, Stop, Pivot, Jump/Fall/Land, with a turn-in-place machine nested in Idle) that picks one of four cardinal clips per state ([Epic: Animation in Lyra](https://dev.epicgames.com/documentation/en-us/unreal-engine/animation-in-lyra-sample-game-in-unreal-engine)).

The cardinal selector applies hysteresis. Forward covers |angle| ≤ 45° + 10° and Backward covers ≥ 135° − 10°, and each dead zone **doubles to 20° once the character is already moving that way**, so committed forward motion holds until ±65° ([LyraLocomotionCpp port](https://github.com/leejeonghun/LyraLocomotionCpp)). Starts, stops, pivots and landings are distance-matched against a baked root-distance curve. Stops target the CMC's predicted stopping distance, and starts advance by real displacement with a playrate clamp of [0.2→0.6, 5]. Cycles scale playrate to speed, clamped to **0.8–1.2**, and stride warping absorbs the remainder. Orientation warping twists the lower body so four clips cover all 360° ([Epic: Animation in Lyra](https://dev.epicgames.com/documentation/en-us/unreal-engine/animation-in-lyra-sample-game-in-unreal-engine)). While idle, a `RootYawOffset` counter-rotates the mesh against the camera-driven actor yaw, clamped to **−120°/+100°**, so the feet stay planted. A turn clip fires when the offset grows too large, and the clip's baked `RemainingTurnYaw` curve consumes the offset. While moving, the offset springs back to zero (stiffness 80, critically damped) ([LyraLocomotionCpp port](https://github.com/leejeonghun/LyraLocomotionCpp)). The exact turn trigger angle is unrecovered. Epic's Game Animation Sample uses **50°** ([GASP docs](https://dev.epicgames.com/documentation/en-us/unreal-engine/game-animation-sample-project-in-unreal-engine)), while forum reports suggest about 90° in Lyra setups. The aim offset is driven by the same root yaw offset, so the upper body keeps pointing at the reticle. Lean is set to yaw rate × 0.0375.

## Movement networking: predicted capsule, 1.7 cm tolerance, smoothed proxies

Fortnite runs on Unreal's character networking, which Epic documents precisely. The owning client simulates each input locally, saves the move, and sends unreliable `ServerMove` RPCs at up to **60 Hz** (45 Hz when throttled). The server re-simulates each move. If the position error exceeds `MAXPOSITIONERRORSQUARED = 3` uu² (about **1.7 cm**), it sends a correction, at most once per 0.1 s, or once per 0.05 s when the error exceeds 15 cm. The client then rewinds to the corrected state and replays its unacknowledged moves ([Epic: Networked Movement in the CMC](https://dev.epicgames.com/documentation/en-us/unreal-engine/understanding-networked-movement-in-the-character-movement-component-for-unreal-engine); [BaseGame.ini](https://github.com/UnrealEngine/UnrealEngine/blob/release/Engine/Config/BaseGame.ini)). Remote characters extrapolate from replicated position and velocity, and only their visible mesh is smoothed: exponentially, over **100 ms for location and 50 ms for rotation**, snapping when the error exceeds 3.84 m ([CharacterMovementComponent.cpp](https://github.com/UnrealEngine/UnrealEngine/blob/release/Engine/Source/Runtime/Engine/Private/Components/CharacterMovementComponent.cpp)). Lyra also replicates a 3-byte quantised acceleration to remote clients, so their animation can detect starts, stops and pivots ([LyraCharacter.cpp](https://github.com/UnrealEngine/UnrealEngine/blob/release/Samples/Games/Lyra/Source/LyraGame/Character/LyraCharacter.cpp)). Fortnite's server tick was measured at about **30 Hz** after Epic's 2018 netcode work, with dips to about 20 Hz early in a match ([GamingBolt](https://gamingbolt.com/epics-stunning-improvements-to-fortnite-netcode-continue-to-impress)); no current figure is public. Hit detection in Lyra runs on the client and the server validates it ([LyraGameplayAbility_RangedWeapon.cpp](https://github.com/mpursley/Lyra_Inventory/blob/main/Source/LyraGame/Weapons/LyraGameplayAbility_RangedWeapon.cpp)). Industry practice caps lag-compensation rewind at around 200–250 ms so that laggy shooters cannot hit players who are already behind cover ([UE forum tutorial](https://forums.unrealengine.com/t/community-tutorial-server-side-rewind-in-unreal-engine-5-and-when-you-should-switch-it-off/2843403)).

## Conclusion

Fortnite's feel comes from three rules applied without exception, not from secret numbers. First, the camera has no lag and the reticle is the camera centre, so everything about aiming is literal. Second, the body always faces the camera, and the animation system absorbs the mismatch between body and camera with root yaw offset, orientation warping and distance matching rather than turning the capsule. Third, the client predicts and the server confirms, at a tolerance tighter than two centimetres, so movement never feels negotiated. A Three.js build that respects those three rules will feel like Fortnite even if every constant is somewhat off. A build that adds camera smoothing, rotates the body toward movement while a weapon is out, or drives movement from root motion will feel wrong however carefully its speeds are tuned. Lyra supplies about 80% of the numbers that matter. The rest are speed ratios, sprint FOV and aim-assist strengths that only measurement in the live game can settle.

The deeper implication for this project is that Fortnite's systems are built to be tuned by data. Speeds are multiplier fields, melee weapons are combo tables with charges and cooldowns, camera modes are curves on a blend stack, and aim assist is a strength table. That is the same spec-driven, modular approach this project already follows, so the parameter table below should be treated as a default preset, ideally as one JSON file, rather than as hard-coded constants.

## Engineering spec: recommended parameters

Source types: **Official** = Epic docs, patch notes, or engine source. **Lyra** = Lyra source or decoded assets, or the third-party Lyra AnimBP port (marked "Lyra-port"). **Measured** = community measurement, calculator or wiki datamine. **Estimated** = inference for tuning. Units are metric for Three.js (1 UE uu = 1 cm = 0.01 m), Y-up.

### Locomotion

| Parameter | Value | Unit | Source | Confidence |
|---|---|---|---|---|
| Run speed (forward, weapon out) | 5.48 | m/s | Measured (wiki + timed run) | Medium |
| Sprint speed (weapon holstered, stamina) | 6.47 | m/s | Measured | Medium |
| Crouch-run speed | 4.18 | m/s | Measured (wiki) | Medium-low |
| Sideways speed modifier | 0.9 | × run | Estimated (official knob, no default) | Low |
| Backward speed modifier | 0.8 | × run | Estimated (official knob, no default) | Low |
| Shooting / reloading speed multiplier | 0.85 | × | Estimated (official knob, no default) | Low |
| ADS move multiplier | 0.6 | × | Estimated | Low |
| Optional burst ("tactical") multiplier on sprint | 1.3 | × | Measured (pre-Ch5 datamine) | Low |
| Max acceleration | 24 | m/s² | Lyra | Medium |
| Braking deceleration (walking) | 14 | m/s² | Lyra | Medium |
| Ground friction / braking friction / factor | 8 / 6 / 1 | — | Lyra | Medium |
| Rotation mode on foot | controller yaw (body = camera yaw) | — | Lyra + Official (directional speed fields) | High |
| Rotation mode while sprinting | orient to movement | — | Estimated (observed) | Low |
| Gravity | −9.8 | m/s² | Lyra (scale 1) | Medium-low for Fortnite |
| Jump initial velocity | 5.0 (apex ≈1.28 m) | m/s | Estimated | Low |
| Air control | 0.3 | 0–1 | Estimated | Low |
| Energy max / sprint drain / regen delay / full refill | 100 / 25 per s / 1.0 / 2.5 | pts, s | Estimated ("refills within a couple of seconds") | Low |
| Slide speed on flat ground | = run speed | m/s | Official | High |
| Slide duration (flat) | 2.5 | s | Estimated ("several seconds") | Low |
| Hurdle max obstacle height | 2.0 | m | Measured (datamine) | Medium-low |
| Hurdle push distances (initial / manual / end) | 1.40 / 1.80 / 1.55 | m | Measured (datamine) | Medium-low |
| Mantle reach above feet | 2.5–3.0 | m | Estimated | Low |
| Mantle fall-cancel cutoff | 50% of max fall damage | — | Official | High |
| Fall damage (non-ranked, v40.40+) | non-lethal: shields→0, HP→1 | — | Official via press | Medium |
| Capsule radius / half-height | 0.40 / 0.90 | m | Lyra | Medium |
| Crouched half-height | 0.65 | m | Lyra | Medium |
| Walkable slope | 46 | ° | Estimated (must exceed 45° build ramps) | Medium |
| Step height | 0.45 | m | Estimated (UE default) | Low |

### Camera

| Parameter | Value | Unit | Source | Confidence |
|---|---|---|---|---|
| Pivot height above feet (standing) | 1.70 | m | Lyra | High (Lyra) / Low (Fortnite) |
| Offset curve X (back) vs pitch | −3.75 @−90°, −3.25 @−40°, −2.50 @+90° (cubic) | m | Lyra (decoded) | High (Lyra) |
| Offset Y (right shoulder) | +0.60 constant | m | Lyra | High |
| Offset Z vs pitch | +0.60 @−90° → −0.10 @0° and above | m | Lyra | High |
| Fortnite-feel scale on X | ≈0.75 (≈2.2 m at level) | × | Estimated | Low |
| Crouch pivot drop / blend | −0.30 / 0.2 ease-in-out | m / s | Lyra | High |
| Position / rotation lag | none | — | Lyra | High |
| Pitch clamp | ±89 | ° | Lyra | High |
| Base FOV | 80° horizontal (≈50.5° vertical at 16:9, Hor+) | ° | Measured + Lyra | Medium-high |
| Sprint FOV widen | +8, eased over 0.25 s | °, s | Estimated (official slider exists, defaults unknown) | Low |
| ADS offset (Lyra) | (−0.75, +0.60, 0) | m | Lyra | High (Lyra) |
| ADS FOV | 70 | ° horizontal | Lyra | High (Lyra) / Medium (Fortnite) |
| ADS blend in / out | 0.22 ease-out exponent 4 / 0.5 | s | Lyra | High |
| Collision probe radius / push-out | 0.05 / 0.02 | m | Lyra (decoded) | High |
| Collision snap-in (centre ray) / ease-in (feelers) / ease-out | instant / 0.10 / 0.15 | s | Lyra | High |
| Hide/fade character when camera closer than | 0.5 | m | Estimated | Medium |
| Shoulder swap | none (right only) | — | Measured (community) | Medium-high |
| On-foot freelook | none | — | Estimated | Medium |

### Look sensitivity

| Parameter | Value | Unit | Source | Confidence |
|---|---|---|---|---|
| Mouse yaw/pitch per count | 0.005555 × sens% | °/count | Measured (calculators) | High |
| Default mouse X/Y | 8 | % | Estimated (pro median eDPI ≈55) | Low |
| Targeting / scope multiplier | 0.5 / 0.5 | × | Lyra (0.5) + community 30–60% | Medium |
| Stick inner deadzone (both sticks) | 0.25 | 0–1 | Lyra | Medium |
| Stick max look rate (hip / ADS) | 220 / 110 | °/s | Estimated | Low |
| Look response curve | exponential (power 2) | — | Estimated (official "Look Input Curve" option exists) | Low |
| Turning boost (stick ≥0.9) | +50% yaw after 0.3 s, ramp 0.3 s | — | Estimated (official option exists) | Low |
| Build-mode sensitivity multiplier | 1 (range 0.1–5) | × | Official (2019) | Medium |
| Gamepad sensitivity presets | 0.5, 0.75, 0.9, 1.0, 1.1, 1.25, 1.5, 1.75, 2.0, 2.5 | × | Lyra | High (Lyra) |

### Aiming, spread and aim assist

| Parameter | Value | Unit | Source | Confidence |
|---|---|---|---|---|
| Trace origin | camera ray, start projected to weapon depth | — | Lyra + Measured (peek behaviour) | High |
| Muzzle-obstruction block | only if obstruction < 1.5 m from muzzle | m | Estimated | Low |
| Max trace range | 250 | m | Lyra | Medium |
| Hitscan classes | AR, SMG, shotgun, pistol | — | Measured (Ch6+) | Medium |
| Projectile classes | sniper (gravity), launchers, throwables | — | Measured | Medium |
| Spread model | heat → spread curve, cooldown after delay | — | Lyra | High (model) |
| AR spread min (ADS / hip) / per shot / cap | 0.5 / 2.5 / +0.35 / 5 | ° | Estimated | Low |
| Spread recovery delay / cooldown | 0.1 / 10 | s / °/s | Estimated | Low |
| Multipliers: ADS / crouch / still / air | 0.4 / 0.8 / 0.85 / 2.0 | × | Estimated (Lyra structure) | Low |
| Standing-still speed threshold + fade range | 0.8 + 0.2 | m/s | Lyra | High (Lyra) |
| Multiplier interpolation rate | 5 | 1/s | Lyra | High (Lyra) |
| First-shot accuracy | still + ADS + spread at min | — | Official (2018) + Lyra | Medium-high |
| Cone sampling | `pow(rand, 1) × halfAngle`, random roll | — | Lyra | High (Lyra) |
| Camera recoil kick (AR) | 0.5 pitch, ±0.2 yaw, recover 10/s after 0.1 s | °, 1/s, s | Estimated | Low |
| AR headshot multiplier | 1.5 | × | Measured (wiki) | High |
| Reference AR (Fury) damage / RoF / mag | 22–26 / 7.45 / 28 | hp, shots/s, rounds | Measured (wiki) | Medium |
| Red crosshair on enemy in effective range | on | — | Official (v10.40) | High |
| Aim assist inner / outer reticle | 0.20 / 0.80 at 30 m projection depth | m | Lyra | High (Lyra) |
| Pull strength inner/outer (hip; ADS) | 0.6/0.5; 0.7/0.4 | × | Lyra | High (Lyra) |
| Slow strength inner/outer (hip; ADS) | 0.6/0.5; 0.7/0.4 | × | Lyra | High (Lyra) |
| Strength lerp in / out | 60 / 4 | 1/s | Lyra | High (Lyra) |
| Max targets / candidate range | 6 / 100 (FOV-scaled) | —, m | Lyra | High (Lyra) |
| Reaction delay on target motion ("human-like") | 0.2 | s | Estimated (from v31.20 description) | Low |
| ADS snap-to-target | none | — | Official (removed v10.40) | High |
| Aim assist enabled for | gamepad input only, strength slider 0–100% | — | Official + Lyra | High |

### Melee

| Parameter | Value | Unit | Source | Confidence |
|---|---|---|---|---|
| Pickaxe damage (player / world / builds) | 20 / 50 / 75 | hp | Measured (wiki) | High |
| Pickaxe swing rate | 1.0 | swings/s | Measured (wiki "attack speed 1") | Medium |
| Pickaxe headshots | none | — | Measured (wiki) | High |
| Weak-point multiplier / lifetime | 2 / ~3 | × / s | Measured / Estimated | High / Low |
| Melee hit test | camera ray + 0.3 m sweep sphere, 2.5 m range | m | Estimated | Low |
| Hold-to-chain | hold Fire auto-chains full combo, tap = single | — | Measured (wiki, many weapons) | High |
| Combo length / finisher | 2–7 hits, knockback finisher | — | Measured | High |
| Full-combo damage budget | 160–230 | hp | Measured | Medium |
| Special (Aim button) wind-up | 1.0 | s | Measured (Kinetic Blade, Typhoon) | Medium |
| Special charges × recharge | 3 × 10 | —, s | Measured | High |
| Block (Lightsaber model) | frontal, ~30 hits capacity, 3 s break cooldown | — | Measured | Medium |
| Air / crouch attack variants | plunge (no fall damage) / uppercut | — | Measured | Medium |
| Move while swinging | free movement, no root motion | — | Estimated | Low |

### Controls (default bindings)

| Action | PC | Controller (Builder Pro core) | Source | Confidence |
|---|---|---|---|---|
| Move / look | WASD / mouse | LS / RS | Measured (wiki, guides) | High |
| Jump (also mantle, hurdle, wall moves) | Space | A / Cross | Measured | High |
| Sprint | Left Shift (hold) | L3 (press) | Measured | High |
| Crouch / slide | Left Ctrl (tap = crouch; hold while sprinting = slide) | R3 | Measured | Medium |
| Fire / melee light | LMB | RT / R2 | Measured | High |
| Target (ADS) / melee special | RMB | LT / L2 | Measured | High |
| Reload | R | X / Square (tap) | Measured | High |
| Interact | E | X / Square (hold) | Measured | High |
| Harvesting tool (melee) | 1 (classic) or dedicated key | Y / Triangle | Measured (conflicting) | Low-medium |
| Weapon slots | 2–6 (classic) or 1–5 (recent) | RB / LB next / previous | Measured (conflicting) | Low-medium |
| Build mode / edit | Q quickbar switch; G edit | B / Circle tap; hold to edit | Measured | Medium |
| Map / emote / auto-run | M / B / = | D-pad / D-pad / option | Measured | Medium |
| Keyboard diagonals | 45° snapped | analog 360° | Measured (wiki) | Medium |

### Animation

| Parameter | Value | Unit | Source | Confidence |
|---|---|---|---|---|
| Locomotion architecture | state machine: Idle/Start/Cycle/Stop/Pivot/Jump-Fall-Land + nested TIP | — | Lyra (Official doc) | High |
| Cardinal bands | F ≤45+DZ, B ≥135−DZ, DZ=10, doubled for current F/B | ° | Lyra-port | High |
| Cycle playrate clamp | 0.8–1.2 (stride warp the rest) | × | Lyra-port | High |
| Start playrate clamp | [lerp(0.2,0.6,α), 5] | × | Lyra-port | High |
| Stride-warp fade-in during start | 0.15 → 0.35 | s | Lyra-port | High |
| Pivot detect / reselect window | dot(vel, accel) < 0 / 0.2 | — / s | Lyra-port | High |
| Root yaw offset clamp (stand) | −120 / +100 | ° | Lyra-port | High |
| Turn-in-place trigger | 60 (range 50–90 to test) | ° | Official GASP 50 / forum ~90 / Estimated | Low-medium |
| Offset blend-out spring | stiffness 80, damping ratio 1 | — | Lyra-port | High |
| Actor yaw follow rate | 720 | °/s | Lyra | Medium |
| Additive lean | yawRate × 0.0375 | ° per °/s | Lyra-port | High |
| Land recovery alpha | map fall time 0–0.4 s → 0.1–1.0 | — | Lyra-port | High |
| Aim offset | yaw = −RootYawOffset, pitch = view pitch, ±90 | ° | Lyra + Estimated range | Medium |
| Upper/lower split | layered blend from spine_01 | — | Estimated | Low |
| Idle break delay | 6–15 | s | Lyra-port | Medium |
| Hit flinch | directional additive, 0.3 s, weight 0.4 | s, × | Estimated | Low |

### Networking

| Parameter | Value | Unit | Source | Confidence |
|---|---|---|---|---|
| Client simulation step | fixed 60 (max sub-step 0.05 s, 8 iterations) | Hz | Official (UE CMC) + Estimated | High |
| Client input send rate | 60 (45 throttled) | Hz | Official (BaseGame.ini) | High (UE) |
| Server tick | 30 | Hz | Measured (2018) | Medium-low for 2026 |
| Correction threshold | 1.7 (√3 uu) | cm | Official (UE) | High (UE) |
| Correction rate limit (normal / >15 cm) | 0.10 / 0.05 | s | Official (UE) | High (UE) |
| Proxy smoothing location / rotation | 0.100 / 0.050 exponential | s | Official (UE) | High (UE) |
| Proxy max smooth / snap distance | 2.56 / 3.84 | m | Official (UE) | High (UE) |
| Proxy animation inputs | rendered displacement + 3-byte quantised accel | — | Lyra | High |
| Movement authority | capsule-driven, no gameplay root motion | — | Lyra + Estimated | High |
| Hit registration | client trace, server validate with rewind | — | Lyra + Estimated | Medium |
| Rewind cap | 200 | ms | Estimated (industry) | Medium |

## Open questions that require in-game measurement

These can be resolved in Fortnite itself, or in UEFN by reading the "Current BR" preset on a Player Movement device:

1. **Exact speeds.** Measure walk, strafe, backpedal, crouch, ADS-move, and the shooting and reloading multipliers with a timed run over a measured UEFN grid. This also settles whether a third "tactical" burst tier still exists above 6.47 m/s, and how the ×1.3 multiplier relates to it.
2. **Acceleration and stopping.** Measure time to top speed and stopping distance from frame-by-frame capture.
3. **Jump.** Measure apex height, hang time (to give gravity scale), air control, and the sprint-jump boost. Also find the jump-fatigue curve and whether coyote time exists.
4. **Stamina.** Measure Energy drain duration, regen delay and refill time in the current season.
5. **Mantle and slide.** Find the maximum mantle reach and animation length, and the slide dash speed, duration and friction.
6. **Character facing while sprinting.** Does the body orient to movement, and at what turn rate?
7. **Camera distance and height.** Measure the real boom distance, shoulder offset and pivot height from screenshots against a known-size object at several pitches. Check whether the offset varies with pitch as Lyra's does.
8. **Camera modes.** Find the default sprint FOV widen, the FOV Min/Max slider defaults, the ADS FOV, offset and blend time per weapon class, and the scope zoom factors.
9. **Factory sensitivity defaults.** Record the defaults for mouse X/Y, Targeting and Scope, the controller look and ADS speeds, turning boost and ramp, deadzones, and look curve.
10. **Spread and recoil.** Measure per-weapon spread angles by shooting a wall at known range, along with bloom growth and recovery and the camera kick per shot. Check whether shotgun pellet patterns are fixed.
11. **Aim assist.** Measure aim-assist strengths, reticle sizes and the post-v31.20 reaction delay, by comparing assisted tracking against a moving bot.
12. **Melee.** Measure pickaxe swing interval and hit-frame timing, melee range and hit shape, weak-point lifetime, and whether swings slow movement.
13. **Turn-in-place.** Find the trigger angle and turn clip length while idle with a weapon, and the aim offset limits.
14. **Bindings.** Confirm the current PC build and harvest key defaults and the factory controller preset (Old School or Builder Pro) on a fresh account.
15. **Networking.** Measure the current server tick rate and correction behaviour (packet capture or network overlay), and whether Fortnite has moved from CMC to the Mover plugin.
