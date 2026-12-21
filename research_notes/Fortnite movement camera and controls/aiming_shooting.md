# Fortnite Battle Royale — Aiming & Shooting Mechanics (for a third-person browser reimplementation)

Source-quality legend: **[official]** = Epic patch notes/blog/source code; **[datamined/wiki]** = Fortnite Wiki / datamine-derived stat tables; **[press]** = games-press reporting of official info; **[community]** = guides/opinion; **[inferred]** = my inference. Lyra (Epic's UE5 sample shooter, built by Epic and modeled on Fortnite-style third-person shooting) source code is used as a concrete reference implementation. Lyra is *not* Fortnite's code, and its numbers are sample defaults, not Fortnite's tuning.

Lyra source used (public mirror of Epic's `UnrealEngine/Samples/Games/Lyra`): https://github.com/mpursley/Lyra_Inventory (files: `Source/LyraGame/Weapons/LyraRangedWeaponInstance.{h,cpp}`, `Source/LyraGame/Weapons/LyraGameplayAbility_RangedWeapon.cpp`, `Plugins/GameFeatures/ShooterCore/Source/ShooterCoreRuntime/{Public,Private}/Input/AimAssistInputModifier.{h,cpp}`). GitHub code search shows the same files at `UnrealEngine/UnrealEngine:Samples/Games/Lyra/...`, which needs Epic account access.

---

## 1. Trace model (camera vs muzzle, cover/corner peeking, hitscan vs projectile)

### Takeaway
Fortnite lets you shoot whatever the over-the-right-shoulder camera can see. This creates the well-known "right-hand peek" advantage, so the effective shot origin sits on the camera/crosshair line, not purely at the muzzle. Epic's Lyra sample shows one concrete way to do this: a **single trace** along the camera ray, with its start moved forward to the point on that ray nearest the weapon. Lyra has no second muzzle→target trace. Projectile handling has flip-flopped. Chapter 5 made most guns projectile with drop. Chapter 6 S1 brought back hitscan for ARs, SMGs and shotguns. Snipers, launchers and throwables stayed projectile throughout.

### Cited Findings
- **Lyra trace origin [official source code]:** `GetTargetingTransform(..., CameraTowardsFocus)` takes the player viewpoint (camera loc/rot) and sets `FocalLoc = CamLoc + AimDir * 1024`. It then moves the start onto the camera aim line at the weapon's depth: `CamLoc = FocalLoc + (((WeaponLoc - FocalLoc) | AimDir) * AimDir)`. So the trace starts at the projection of the weapon location onto the camera ray. This skips geometry between the camera and the character, but the trace still runs along the crosshair line. The fire ability uses `CameraTowardsFocus`, with `EndAim = StartTrace + AimDir * MaxDamageRange` (default `MaxDamageRange = 25000` cm). Alternative sources exist in the enum (`PawnTowardsFocus`, `WeaponTowardsFocus`, `WeaponForward`), but the shipping fire path uses the camera ray — [Lyra LyraGameplayAbility_RangedWeapon.cpp](https://github.com/mpursley/Lyra_Inventory/blob/main/Source/LyraGame/Weapons/LyraGameplayAbility_RangedWeapon.cpp)
- **Lyra trace shape [official source]:** Each bullet does a line trace. If `BulletTraceSweepRadius > 0`, it also does a sphere sweep (a "fat bullet"), used only if the line trace missed a pawn — [Lyra LyraGameplayAbility_RangedWeapon.cpp](https://github.com/mpursley/Lyra_Inventory/blob/main/Source/LyraGame/Weapons/LyraGameplayAbility_RangedWeapon.cpp); fields in [LyraRangedWeaponInstance.h](https://github.com/mpursley/Lyra_Inventory/blob/main/Source/LyraGame/Weapons/LyraRangedWeaponInstance.h)
- **Right-hand peek [community]:** "Fortnite allows players to shoot at any target they can see, while the camera is placed over the right shoulder." Peeking right keeps you covered while you can still fire. A left peek fully exposes you — [Sportskeeda](https://www.sportskeeda.com/esports/news-fortnite-how-shoot-without-getting-shot-back); [esports.gg right-hand peeks](https://esports.gg/news/fortnite/fortnite-mechanics-right-hand-peaks-and-angles-fortnite-pro-tips)
- **No shoulder swap [community]:** Fortnite has no option to swap the camera to the left shoulder, which disadvantages left-side peeks — [DBLTAP](https://www.dbltap.com/posts/6018415-fortnite-desperately-needs-an-option-to-shoulder-swap)
- **"Ghost peeking" (2018) [press]:** The bullet trace sat about a foot higher than the gun barrel. An animation/IK quirk while crouching on slopes let players shoot over cover while their mesh stayed hidden. Epic fixed it (patch ~v5.1, mid-2018) — [PCGamesN](https://www.pcgamesn.com/fortnite/fortnite-ghost-peeking-fix); [GameSpot](https://gamespot.com/articles/fortnite-update-51-fixes-ghost-peeking-but-it-crea/1100-6460779/). This confirms the trace origin is **not** the visual barrel.
- **Two/three-trace approaches in other TPS games [community/dev blog]:** In Monday Night Combat, the camera trace hit the enemy but the weapon trace hit world geometry, so no damage was dealt. Their solution used three ray traces (camera, hand, and a reconcile step) — [Forrest Smith, "Adventures with Guns in a Third Person Shooter"](https://www.forrestthewoods.com/blog/adventures_with_guns_in_a_third_person_shooter/). Another devlog fires one trace from screen center and one from the muzzle and compares the hits — [ModDB devlog](https://www.moddb.com/games/mgu/news/handling-third-person-perspective-shooting-devlog-1)
- **Chapter 5 (Dec 2023 →) [press]:** Most guns became projectile-based with drop over distance. Shotguns and the Tri-Beam laser rifle stayed hitscan, and snipers were already projectile. Epic gave no official reason — [esports.net](https://www.esports.net/news/fortnite/fortnite-hitscan-weapons/); [VideoGamer](https://www.videogamer.com/news/fortnite-makes-groundbreaking-change-in-the-new-season)
- **Chapter 2 Remix (Nov 2024) [press]:** Every weapon was hitscan except snipers, which stayed projectile — [esports.net](https://www.esports.net/news/fortnite/fortnite-hitscan-weapons/)
- **Chapter 6 S1 (Dec 2024) [press, quoting official social]:** Epic's Fortnite ANZ account said Chapter 6 Season 1 weapons are HITSCAN — [Dexerto](https://jamtest.dexerto.com/fortnite/fortnite-hitscan-weapons-return-chapter-6-player-rejoice-2995066); [ComicBook](https://comicbook.com/gaming/news/fortnite-chapter-6-hitscan-weapons)
- **Current class split [community, Jan 2025]:** Hitscan covers shotguns, ARs and SMGs. Projectile covers snipers (gravity-affected; aim with the scope's drop dashes), grenade launchers (arc plus delayed detonation), rocket launchers (straight line, explode on impact) and throwables — [Dignitas](https://dignitas.gg/articles/hitscan-vs-projectiles-in-fortnite)
- **Projectile parameters [wiki/press]:** A weapon's bullet type defines its speed and gravity — [Fortnite Wiki: Weaponry](https://fortnite.fandom.com/wiki/Weaponry_(Battle_Royale)) (search snippet only; page fetch blocked). Epic has shipped bullet-drop reductions by lowering gravity on sniper projectiles, with no published numbers — [VideoGamer](https://www.videogamer.com/news/epic-games-just-released-this-divisive-weapon-buff-in-fortnite)

### Inferences
- [inferred] Recommended reimplementation, matching observed Fortnite behaviour:
  1. Ray from the camera through screen center. Start it at the camera ray's point nearest the weapon/chest, as Lyra does, so geometry behind the player is ignored. Find the aim point P (first hit, or max range).
  2. Optionally run a short **muzzle-obstruction check** (muzzle → P). Fortnite's right-peek advantage implies Fortnite is permissive and mostly honours the camera ray. A reasonable compromise is to block only when the obstruction is very near the muzzle (e.g. <1–2 m, gun inside a wall). Show a blocked-reticle indicator when that happens.
  3. Apply spread as a cone around the camera aim direction, as Lyra does, not the muzzle direction.
- [inferred] For projectiles, spawn the projectile from the muzzle aimed at P, or from the camera-line start for consistency. Simulate it with constant velocity plus gravity. Muzzle spawning makes close-range peeks behave like the visual. Camera-line spawning reproduces Fortnite's "shoot what you see".

### Gaps
- I found no official Epic statement on whether Fortnite does a second muzzle trace, or exactly how it handles muzzle obstruction.
- I found no reliable datamined sniper bullet velocity or gravity numbers. One AI-generated page claims ~3000–3500 uu/s with no source; I treat it as unreliable.
- It is unclear whether, after Chapter 6, any new weapons in later seasons (late 2025–2026) reverted to projectile. I found no source.

---

## 2. Crosshair: position, reticle types, dynamic expansion

### Takeaway
The crosshair is at screen center, with the camera offset over the right shoulder. Each weapon class has its own reticle (cross, shotgun circle, sniper scope). The reticle expands with spread/bloom. Since v10.40 the crosshair turns **red** when it is over an enemy inside the weapon's effective range.

### Cited Findings
- The reticle widens as bloom grows. When the reticle has expanded, shots are less likely to land at the center dot. The first shot is most accurate because the crosshair hasn't expanded yet — [Dot Esports](https://dotesports.com/fortnite/news/how-to-reduce-bloom-in-fortnite)
- "crosshairs now turn red while pointed at an enemy target that is within effective range" (v10.40, Sept 2019) **[official, quoted]** — [Fortnite Tracker](https://fortnitetracker.com/article/673/epic-adjusts-controller-sensitivity-and-aim-a/)
- Lyra exposes the current diametrical spread angle (`GetCalculatedSpreadAngle()` × multiplier) for reticle widgets to draw expansion — [LyraRangedWeaponInstance.h](https://github.com/mpursley/Lyra_Inventory/blob/main/Source/LyraGame/Weapons/LyraRangedWeaponInstance.h)

### Inferences
- [inferred] Draw reticle arm offset = `tan(spreadHalfAngle) / tan(FOV/2) * (screenHeight/2)` so the drawn circle matches the actual cone.

### Gaps
- I found no authoritative per-weapon reticle catalogue or pixel sizes.

---

## 3. Spread / bloom

### Takeaway
Fortnite's spread is random within a cone, the "bloom" that shows as reticle expansion. It shrinks with ADS, crouching and standing still, grows when jumping or moving, and grows per shot before recovering. **First-shot accuracy** (perfect accuracy) is granted when standing still and ADS'd with spread fully recovered. Lyra implements exactly this model through heat curves and multipliers.

### Cited Findings
- **First-shot accuracy conditions [official, 2018 Shooting Test blog via search snippet]:** standing still, aiming (not hip-fire), and aim spread at peak accuracy. The spread threshold is per-weapon — [Fortnite news "Shooting Test" Feb 2018](https://www.fortnite.com/news/shooting-test-1?lang=en-US) (direct fetch returned 403; content from search snippet). The 2018 post may be outdated.
- **Community-observed modifiers [community]:** Crouching reduces spread and bloom. Shotguns also bloom, so consecutive shots spread their pellets more. Some claim weapon-swapping resets first-shot accuracy, which I couldn't verify for the current build — [Dot Esports](https://dotesports.com/fortnite/news/how-to-reduce-bloom-in-fortnite); [Sportskeeda](https://www.sportskeeda.com/esports/how-control-bloom-fortnite)
- **Lyra spread model [official source]:**
  - `HeatToHeatPerShotCurve`: heat added per shot as a function of current heat (usually flat).
  - `HeatToSpreadCurve`: maps heat to spread angle in degrees, diametrical. The curve's X range sets min/max heat, and its Y range sets min/max spread.
  - `HeatToCoolDownPerSecondCurve`: heat decay per second as a function of heat.
  - `SpreadRecoveryCooldownDelay`: seconds after the last shot before cooldown begins.
  - `AddSpread()` on each shot runs `heat = clamp(heat + HeatPerShot(heat))` and `spread = HeatToSpread(heat)`. In `UpdateSpread`, if `timeSinceFired > delay`, then `heat -= Cooldown(heat) * dt`.
  - Multipliers (all default 1.0, interpolated via `FInterpTo`):
    - `SpreadAngleMultiplier_Aiming`, scaled by ADS camera blend weight.
    - `SpreadAngleMultiplier_StandingStill`, which fades out between `StandingStillSpeedThreshold = 80 cm/s` and +`StandingStillToMovingSpeedRange = 20 cm/s` at `TransitionRate_StandingStill = 5`.
    - `SpreadAngleMultiplier_Crouching` (rate 5).
    - `SpreadAngleMultiplier_JumpingOrFalling` (rate 5).
  - Final spread = base × Aim × Still × Crouch × JumpFall.
  - First-shot accuracy: `bHasFirstShotAccuracy = bAllowFirstShotAccuracy && spreadAtMin && multipliersAtMin`. When true, shots are perfectly accurate.
  - [LyraRangedWeaponInstance.h](https://github.com/mpursley/Lyra_Inventory/blob/main/Source/LyraGame/Weapons/LyraRangedWeaponInstance.h); [.cpp](https://github.com/mpursley/Lyra_Inventory/blob/main/Source/LyraGame/Weapons/LyraRangedWeaponInstance.cpp)
- **Lyra cone sampling [official source]:** `fromCenter = pow(rand(), SpreadExponent) * halfAngle` and `around = rand()*360`. `SpreadExponent = 1` gives uniform radial distance (which is center-biased in area). Higher values cluster shots more tightly. Shotguns use `BulletsPerCartridge > 1`, with each pellet sampled independently — [LyraGameplayAbility_RangedWeapon.cpp](https://github.com/mpursley/Lyra_Inventory/blob/main/Source/LyraGame/Weapons/LyraGameplayAbility_RangedWeapon.cpp)
- **Shotgun pellets [community, Jan 2025]:** Each pellet deals fixed damage subject to falloff. Example: 10 pellets × 16 dmg = 160 if all hit, before headshot — [Dignitas](https://dignitas.gg/articles/hitscan-vs-projectiles-in-fortnite)

### Inferences
- [inferred] Suggested starting tuning (estimates, not Fortnite data). AR: min spread ~0.5° ADS / ~2.5° hip, +0.35° per shot, cap ~5°, recovery delay 0.1 s, cooldown ~10°/s. Multipliers: ADS ×0.4, crouch ×0.8, standing still ×0.85, air ×2.0. Enable first-shot accuracy for ARs, pistols and snipers. Shotguns should use a fixed pellet pattern or per-pellet cone.
- [inferred] Fortnite shotgun patterns are widely reported as fixed (non-random) spread patterns, but I found no source in this session. Treat as unverified.

### Gaps
- I found no datamined Fortnite numeric spread values (degrees, bloom per shot, recovery rate) for any current weapon.
- No source confirms whether Chapter 5 "reduced/removed bloom". Searches of v28.00 notes found nothing about bloom. Chapter 5 Mod Bench attachments did affect recoil and accuracy — [MP1st](https://mp1st.com/title-updates-and-patches/fortnite-update-4-08-for-v28-00-released-patch-notes-and-datamined-content-listed).

---

## 4. Recoil

### Takeaway
I found little authoritative data. Fortnite has visual and camera kick, with Chapter 5 "Mod Bench" attachments that reduce recoil. Lyra handles recoil-like inaccuracy through the spread/heat system rather than camera pitch kick.

### Cited Findings
- Chapter 5 introduced weapon mods, including recoil-reducing mods, bought at Mod Benches for Bars (datamined preview at v28.00) — [MP1st](https://mp1st.com/title-updates-and-patches/fortnite-update-4-08-for-v28-00-released-patch-notes-and-datamined-content-listed)
- Lyra's `ULyraRangedWeaponInstance` contains no camera-recoil fields. Inaccuracy comes only from heat-driven spread — [LyraRangedWeaponInstance.h](https://github.com/mpursley/Lyra_Inventory/blob/main/Source/LyraGame/Weapons/LyraRangedWeaponInstance.h)

### Inferences
- [inferred] For a reimplementation, add a small upward camera pitch kick per shot (e.g. 0.3–0.8° for ARs) with slight random yaw (±0.2°), recovering at an exponential rate of ~8–12/s after 0.1 s. Keep spread as the main source of inaccuracy, as Fortnite does.

### Gaps
- I found no datamined Fortnite recoil patterns, magnitudes or recovery rates.

---

## 5. ADS ("Targeting")

### Takeaway
ADS narrows FOV and spread, and has a separate sensitivity (controller: "Aim Sensitivity (ADS)" plus separate ADS horizontal/vertical speeds). Snipers use a scope overlay with drop dashes.

### Cited Findings
- v10.40 added separate Look and ADS sensitivity, ADS horizontal/vertical speed, turning boost with ramp time (standard and ADS), Look Dampening Time, Look Input Curve and Aim Assist Strength **[official, via press]** — [Fortnite Tracker](https://fortnitetracker.com/article/673/epic-adjusts-controller-sensitivity-and-aim-a/)
- Community controller settings commonly put ADS sensitivity below look sensitivity, e.g. Look 6–7 / ADS 4–5. Advanced ADS speeds range from ~8–17% — [esports.net](https://www.esports.net/wiki/guides/fortnite-best-controller-settings/); [prosettings.net](https://prosettings.net/guides/fortnite-controller-settings/)
- Lyra blends the spread ADS multiplier by the ADS camera-mode blend weight, so accuracy improves gradually through the transition — [LyraRangedWeaponInstance.cpp](https://github.com/mpursley/Lyra_Inventory/blob/main/Source/LyraGame/Weapons/LyraRangedWeaponInstance.cpp)
- Sniper scopes show drop dashes for range compensation — [Dignitas](https://dignitas.gg/articles/hitscan-vs-projectiles-in-fortnite)

### Inferences
- [inferred] Reasonable defaults: ADS transition ~0.15–0.25 s, FOV ×0.75–0.8 for ARs, ×0.25 or less for scopes, ADS move speed ~50–60% of jog, and ADS sensitivity multiplier ≈ ratio of tan(FOV/2) for consistent feel.

### Gaps
- I found no official ADS transition times, ADS movement speed multiplier or per-weapon zoom values.

---

## 6. Damage model

### Takeaway
Most ARs use a 1.5× headshot multiplier. Damage, fire rate, magazine and reload vary by rarity. Per-weapon distance falloff curves exist (Lyra: `DistanceDamageFalloff` curve). The player has 100 HP and 100 shield.

### Cited Findings
- **Fury Assault Rifle (Ch6 S1, v33.00 → 24 Jan 2025) [wiki/datamined]:** Medium Bullets, 1.5× headshot, 22 (Common) – 26 (Legendary) damage, fire rate 7.45, 28-round magazine, reload ~2.9 s (Common) → ~2.3 s (Legendary) — [Fortnite Wiki: Fury AR](https://fortnite.fandom.com/wiki/Fury_Assault_Rifle) (from search snippet)
- **Enhanced Fury AR (Mythic) [wiki]:** 1.5× headshot, fire rate 7.6, 28 damage, ~2.25 s reload — [Fortnite Wiki](https://fortnite.fandom.com/wiki/Enhanced_Fury_Assault_Rifle)
- **Other Ch6-era ARs [wiki]:**
  - Combat AR: 1.5× headshot, fire rate 9, 35-round magazine.
  - Hammer AR: fire rate 5.8, 27–35 damage.
  - Heavy AR: 1.5× headshot, fire rate 3.75.
  - [Fortnite Wiki: Combat AR](https://fortnite.fandom.com/wiki/Combat_Assault_Rifle); [Hammer AR](https://fortnite.fandom.com/wiki/Hammer_Assault_Rifle)
- **Ballistic mode (separate tactical mode) [wiki]:** ARs use 4× headshot multipliers, so it is not comparable to BR — [Fortnite Wiki: Striker AR (Ballistic)](https://fortnite.fandom.com/wiki/Striker_AR_(Ballistic))
- **Lyra damage hooks [official source]:**
  - `DistanceDamageFalloff` curve (cm → multiplier; no data means no falloff).
  - `MaterialDamageMultiplier` per physical-material gameplay tag (e.g. head), multiplied together.
  - `MaxDamageRange = 25000` cm.
  - [LyraRangedWeaponInstance.h/.cpp](https://github.com/mpursley/Lyra_Inventory/blob/main/Source/LyraGame/Weapons/LyraRangedWeaponInstance.cpp)

### Inferences
- [inferred] Implement headshots via a head hitbox tag (×1.5 for ARs/SMGs, higher for snipers, e.g. ×2–2.5). Use a falloff curve flat to ~25–50 m, then dropping to ~70–80%.

### Gaps
- I could not verify these in this session: 100/100 HP/shield, sniper headshot multipliers, falloff distances, whether reload cancels sprint, or SMG/pistol/shotgun stats for current seasons. The wiki fetch was paywalled (402).

---

## 7. Controller aim assist

### Takeaway
Fortnite's aim assist (since the v10.40 rebuild, Sept 2019) is **screen-space**. Strength depends on the target's distance from the reticle, and several targets are weighted so the system doesn't jump between them. "Target snapping" (ADS-spam lock-on) was limited in v7.40 and **removed in v10.40**. v31.20 (17 Sept 2024, Ch5 S4) added a "human-like" model that simulates human reaction time when tracking moving targets, reducing "superhuman stickiness". Players get an Aim Assist Strength slider (0% disables it). Lyra's `UAimAssistInputModifier` is a ready reference implementation with explicit defaults: inner/outer reticle **slowdown (friction)** plus **pull (rotational follow)**, separate hip and ADS strengths.

### Cited Findings
- **v7.40 [official patch notes]:** Each ADS press after the first adds a delay before the "snap-to" applies, up to 5 s, to stop ADS spam keeping the crosshair locked on targets indefinitely — [v7.40 Patch Notes](https://www.fortnite.com/patch-notes/v7-40)
- **v10.40 rebuild (Sept 2019) [official, quoted]:** "We've implemented a new aim assist system that calculates targets in screen space"; "applies different aim assist strengths based on that target's distance from the reticle"; it tracks multiple weighted targets so a new target is less likely to steal assist; "We have also removed the ability to use target snapping (aka 'Left trigger spam')" — [Fortnite Tracker](https://fortnitetracker.com/article/673/epic-adjusts-controller-sensitivity-and-aim-a/)
- **v12.50 / v12.61 (2020) [press/datamine]:** Legacy aim assist option removed. PC controller assist was later quietly reduced (reported as 240 Hz → 60 Hz behaviour parity) — [Ginx](https://www.ginx.tv/en/?p=4499); [Dexerto](https://www.dexerto.com/fortnite/fortnite-aim-assist-nerfed-unannounced-v12-61-pc-hotfix-1372450); [Dot Esports](https://dotesports.com/?p=249953)
- **v31.20 (17 Sept 2024) [official via press]:**
  - Patch notes: "human-like" aim assist on all platforms that models human reaction time, aiming to match how unassisted mouse-and-keyboard players track moving targets.
  - Dev Jibb Smart said it reduces "superhuman stickiness", that the intent is realism rather than stronger/weaker, that most of the system is unchanged, and "We're not finished tuning aim assist."
  - Sources: [Dexerto](https://dexerto.com/fortnite/fortnite-dev-explains-v31-20s-aim-assist-nerfs-reveals-theres-more-to-come-2902192); [ProGameGuides](https://progameguides.com/fortnite/fortnite-update-adds-human-like-aim-assist-for-controllers). VideoGamer framed it as a buff — [VideoGamer](https://www.videogamer.com/news/fortnite-aim-assist-buff). **Sources conflict on buff vs nerf.**
- **Aim Assist Strength setting [official via guides]:** In advanced controller options, 0% disables aim assist, and 100% is the common recommendation — [Epic Help (403 on fetch; via search snippet)](https://www.epicgames.com/help/fortnite-battle-royale-c-202300000001636/a202300000011744); [Dexerto settings guide](https://dexerto.com/fortnite/best-fortnite-aim-assist-settings-for-pc-mobile-console-2478520). A guide mentions separate "precision" and "tracking" strength sliders, but this is unverified and I found no primary source.
- **Lyra `FAimAssistSettings` defaults [official source code]** — [AimAssistInputModifier.h](https://github.com/mpursley/Lyra_Inventory/blob/main/Plugins/GameFeatures/ShooterCore/Source/ShooterCoreRuntime/Public/Input/AimAssistInputModifier.h), [.cpp](https://github.com/mpursley/Lyra_Inventory/blob/main/Plugins/GameFeatures/ShooterCore/Source/ShooterCoreRuntime/Private/Input/AimAssistInputModifier.cpp):

  | Field | Default | Meaning |
  |---|---|---|
  | AssistInnerReticleWidth/Height | 20 / 20 | inner assist box, world units projected at `ReticleDepth` |
  | AssistOuterReticleWidth/Height | 80 / 80 | outer assist box |
  | TargetingReticleWidth/Height | 1200 / 675 | region gathering candidate targets |
  | ReticleDepth | 3000 | depth (cm) at which reticle boxes are projected to screen |
  | TargetRange | 10000 cm | scaled by FOV |
  | PullInnerStrengthHip / PullOuterStrengthHip | 0.6 / 0.5 | fraction of target-relative motion followed |
  | PullInnerStrengthAds / PullOuterStrengthAds | 0.7 / 0.4 | |
  | SlowInnerStrengthHip / SlowOuterStrengthHip | 0.6 / 0.5 | fraction look rate is reduced |
  | SlowInnerStrengthAds / SlowOuterStrengthAds | 0.7 / 0.4 | |
  | Pull/Slow LerpInRate | 60 /s | `FInterpConstantTo` ramp up |
  | Pull/Slow LerpOutRate | 4 /s | ramp down (~0.25 s from 1→0) |
  | PullMaxRotationRate / SlowMinRotationRate | 0 (disabled) | FOV-scaled caps |
  | MaxNumberOfTargets | 6 | |
  | TargetScore_AssistWeight / ViewDot / ViewDotOffset / ViewDistance | 10 / 50 / 40 / 0.25 | target sort scoring |
  | StrengthScale | 1.0 | |
  | bRequireInput, bApplyPull, bApplySlowing, bApplyStrafePullScale, bUseDynamicSlow, bUseRadialLookRates, bEnableAsyncVisibilityTrace | all true | |
  | TargetWeightCurve | asset-supplied | weight vs time-on-target (0→1) |

- **Lyra algorithm (`UpdateRotationalVelocity`) [official source]:**
  1. For each visible target under the outer reticle, `RotationNeeded += target.GetRotationFromMovement(view) * AssistWeight`. This is the rotation needed to compensate for target and player relative movement this frame. Pull and slow come from inner vs outer reticle × hip/ADS × AssistWeight.
  2. Multiply strengths by `StrengthScale * SettingStrengthScalar`, then ramp toward the target strengths at the in/out lerp rates.
  3. Inputs count as active only beyond the stick deadzone (default 0.25). With `bRequireInput`, nothing is applied unless the look or move stick is active.
  4. **Pull:** `PullRotation = RotationNeeded * PullStrength`. If only moving (no look input), scale by |strafe input| to avoid yanks when running past targets. Clamp to `PullMaxRotationRate*FOVScale*dt` if set. Add `PullRotation/dt` to view rotational velocity.
  5. **Slow:** `SlowRates = LookRates * (1 - SlowStrength)`. With dynamic slow, if the player steers in the same direction as the remaining `RotationNeeded`, add that back as a boost, so slow never fights tracking. Clamp to at least `SlowMinRotationRate` and at most normal look rates. Final yaw/pitch velocity = stick × SlowRates.
- **Lyra misc [official source]:** The default `SettingStrengthScalar` is 1.0 for Normal targeting and 0.5 otherwise, then overridden by the user's sensitivity-table setting — [AimAssistInputModifier.cpp](https://github.com/mpursley/Lyra_Inventory/blob/main/Plugins/GameFeatures/ShooterCore/Source/ShooterCoreRuntime/Private/Input/AimAssistInputModifier.cpp)

### Inferences
- [inferred] Port Lyra's modifier nearly 1:1 for the browser game. Project each target's capsule bounds to screen, test overlap with inner/outer boxes, and compute AssistWeight from time-on-target. The Fortnite v31.20 "human-like" change can be approximated with a reaction delay: base `RotationNeeded` on target velocity sampled ~150–250 ms ago, or low-pass filtered, rather than the instantaneous delta. That removes perfect same-frame tracking of direction changes ("stickiness").
- [inferred] Do not implement ADS snap-to-target; Fortnite removed it in 2019. Expose a 0–100% strength slider mapped to `StrengthScale`.
- [inferred] Gate aim assist to gamepad input only, as Lyra's `GetFOVScale(PC, ECommonInputType::Gamepad)` path implies.

### Gaps
- I found no official or datamined numeric values for Fortnite's own aim-assist strengths, reticle sizes or ranges.
- I found no confirmed Chapter 4 aim-assist changes. The specific "Chapter 4/5 nerf" premise is only partly supported: the documented change is v31.20 (Ch5 S4, Sept 2024). Post-2024 changes into 2026 were not found.

---

## 8. Hit registration / networking

### Takeaway
Fortnite's exact model is not publicly documented. Epic has said the server verifies hits. Lyra, Epic's reference, does **client-side hit detection with server validation**: the local client traces and sends target data to the server. Industry-standard favour-the-shooter uses server-side rewind with a cap.

### Cited Findings
- A 2018 GDC talk by Fortnite devs reportedly said "we use different methods to verify things like hits on the server" without detail. Forum speculation says detection is mostly client-side with server validation, unconfirmed — [Unreal forums](https://forums.unrealengine.com/t/how-does-fortnite-handle-weapon-projectile-collision-with-players-server-side/137558)
- Lyra runs bullet traces only when `AvatarPawn->IsLocallyControlled()` and builds hit results locally. Bullet FX are skipped on dedicated servers. Hits are sent as ability target data to the server, per the GAS pattern — [LyraGameplayAbility_RangedWeapon.cpp](https://github.com/mpursley/Lyra_Inventory/blob/main/Source/LyraGame/Weapons/LyraGameplayAbility_RangedWeapon.cpp)
- General favour-the-shooter/rewind practice: the server rewinds to the client's fire timestamp before evaluating hits (Valorant) and caps rewind (Apex ~250 ms is cited). Epic's UE community tutorial warns that unbounded rewind lets laggy shooters kill players already behind cover — [Valorant dev post](https://playvalorant.com/en-us/news/dev/the-state-of-hit-registration/); [UE forum tutorial](https://forums.unrealengine.com/t/community-tutorial-server-side-rewind-in-unreal-engine-5-and-when-you-should-switch-it-off/2843403); [EA forum (Apex)](https://forums.ea.com/discussions/apex-legends-feedback-en/stop-rewarding-laggers-limit-client-side-hit-registration-to-200ms-in-the-past/8435746/replies/8435747)

### Inferences
- [inferred] For a browser game: trace on the client and send `{fireTime, origin, dir, hitTargetId, hitPoint}`. The server validates that the target's lag-compensated hitbox (history buffer, cap ~200–250 ms) is within tolerance of the claimed hit and that line of sight from the camera-line origin is clear. The client shows the hitmarker/damage number optimistically.

### Gaps
- I found no official Epic documentation of Fortnite's hit-validation scheme, rewind window or tick rate.
