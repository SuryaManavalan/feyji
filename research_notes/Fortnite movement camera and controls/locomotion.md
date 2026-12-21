# Fortnite BR Character Locomotion (Chapter 5+ era, with Chapter 1–4 notes)

> Overall confidence note: Epic does **not** publish absolute default locomotion numbers. The UEFN/Verse docs expose every knob (with units of cm/s) but every default reads "Don't Override" / unspecified. No reliable public datamine of absolute uu/s values was found within this session's budget. Most hard numbers below are therefore **relative** (percentages, multipliers from leaks) or **measured** by journalists. Where I supply Unreal Engine CharacterMovementComponent (CMC) defaults, they are engine defaults, not Fortnite's values. 1 uu = 1 cm throughout.

## 1. Ground speeds (walk / run / sprint / tactical sprint / crouch / strafe / backpedal / ADS)

### Takeaway
Fortnite's locomotion model has distinct speed tiers exposed as WalkSpeed (min), JogSpeed (non-forward, e.g. backward), RunSpeed (forward, default), SprintSpeed, plus directional multipliers for backward and sideways movement, and separate multipliers while shooting/reloading. The best available absolute measurement (2026) puts base run ≈ 5.5 m/s and sprint ≈ 6.5 m/s (measured, medium-low confidence). Chapter 5 S1 launched with slower run/sprint and faster strafe/backpedal, and Epic partly reverted this within weeks.

### Cited Findings
- **Official speed-tier model (Verse `fort_locomotion_component`)**: `WalkSpeed` = "Minimum movement speed (cm/s) the character can move. Clamps at 0.0"; `JogSpeed` = ground speed while jogging in cm/s, applies "when the character is not running, such as when moving backward"; `RunSpeed` = ground speed while running in cm/s, "Forward movement is considered running by default, so this is the forward speed"; `BackwardSpeedModifier` (0.0–1.0) multiplier while moving backwards; `SidewaysSpeedModifier` (0.0–1.0) multiplier while moving sideways; `Acceleration`; `AirControl` (0–1). No defaults listed. — [Epic Verse API: fort_locomotion_component](https://dev.epicgames.com/documentation/fortnite/verse-api/fortnitedotcom/characters/fort_locomotion_component)
- **Sprint component**: `SprintSpeed` "Ground speed while sprinting, in cm/s"; `SprintAcceleration`; `SprintEnergyCost` ("Energy consumption per second, when actively Sprinting"); `SprintJumpEnergyCost` (energy per jump while sprinting); `ShoulderBash` (logic). Also the docs note "By default, the character is always considered to be sprinting when moving forward" for the sprint-speed field. — [Epic Verse API: fort_sprint_component](https://dev.epicgames.com/documentation/fortnite/verse-api/fortnitedotcom/characters/fort_sprint_component); [SetSprintSpeed](https://dev.epicgames.com/documentation/fortnite/verse-api/fortnitedotcom/characters/fort_locomotion_component/setsprintspeed)
- Character prefab docs: "All numeric fields use the following units… Speeds: cm per second (cm/s)"; the `fort_player_character` template has WalkSpeed and JogSpeed fields; numeric fields have min 0; no defaults published. — [Modify character prefab mechanics](https://dev.epicgames.com/documentation/fortnite/modify-character-prefab-mechanics-in-fortnite)
- Crouch has its own `SetCrouchWalkSpeed` (fort_crouch_component). — [Verse API: SetCrouchWalkSpeed](https://dev.epicgames.com/documentation/fortnite/verse-api/fortnitedotcom/characters/fort_crouch_component/setcrouchwalkspeed)
- **Player Movement device (UEFN)** exposes: Walk Maximum Speed, Crouch Maximum Walk Speed, Sprint Maximum Speed, Tactical Sprint Speed Multiplier ("Minimum multiplier applied to maximum sprint speed when tactical sprint is at its highest speed"), Tactical Sprint Jump Multiplier, **Reloading Speed Multiplier** and **Shooting Speed Multiplier** (speed multipliers while reloading / shooting, can differ per movement mode), DBNO Maximum Speed (downed crawl). All default "Don't Override". Preset choices: "Current BR" or "Current Ballistic". — [Using Player Movement devices](https://dev.epicgames.com/documentation/en-us/fortnite/using-player-movement-devices)
- **Measured absolute values (2026)**: a Pocket Tactics/Pulse timed traversal of 1,836 m reported base running ≈ **5.48 m/s** (~548 cm/s) and sprinting ≈ **6.47 m/s** (~647 cm/s) "following a recent update" (March 2026); method is stopwatch over a known distance, so ±5–10%. (Page could not be fetched directly; figures from search snippet.) — [Pulse/Pocket Tactics via search](https://www.pulse.bot/gaming/news/for-science-i-raced-across-1836-metres-in-fortnite-at-half-of-usain-bolts-top-speed-885d064a-88cd-423b-9356-974ae7211add/)
- **Leaked tactical sprint multiplier (pre-Ch5, Sept 2023)**: sprint speed multiplier reduced **×1.4 → ×1.3** (datamined by GMatrixGames, unconfirmed by Epic). — [DBLTAP, 6 Sep 2023](https://www.dbltap.com/posts/leak-tactical-sprint-nerfed-in-fortnite-chapter-5-01h9nt6s6dkp)
- **Chapter 5 S1 launch (Dec 2023), official list via Fortnite X account**: crouching slower but stealthier; *faster* movement going forwards/backwards (other summaries say sideways and backward faster); run and sprint speeds "slightly slower"; stamina regenerates quicker; new animations. — [GGRecon](https://www.ggrecon.com/guides/fortnite-movement-changes-chapter-5-season-1-explained/); [TechRadar, 19 Dec 2023](https://techradar.com/gaming/consoles-pc/fortnite-players-rejoice-running-speed-has-been-increased-in-the-latest-update)
- **v28.01.01 (19 Dec 2023)**: running and crouching speed increased; camera movement reduced; view when starting sprint altered; animations retimed to new speeds; PC Custom Diagonal Movement settings reset. — [TechRadar](https://techradar.com/gaming/consoles-pc/fortnite-players-rejoice-running-speed-has-been-increased-in-the-latest-update)
- **v28.10 (Jan 2024)**: Charlie Intel reports Ch5 sprint was ~20% slower than Ch4 and energy took 1 s longer to refill, and that 28.10 **reverted sprint speed and energy regen to Chapter 4 values**. Epic's stated rationale for the original nerf: to "better fit the current ideal pace of Fortnite BR". — [Charlie Intel, 25 Jan 2024](https://charlieintel.com/fortnite/fortnite-movement-nerfs-make-players-feel-like-theyre-running-in-mud-299890); **contradicted in framing** by [EarlyGame, 23 Jan 2024](https://earlygame.com/news/fortnite/sprinting-speed-nerfed-v28-10), which describes v28.10 as *the* ~20% sprint nerf plus +1 s recharge (likely a misreading; Charlie Intel's "revert" reading is more consistent with the Dec 2023 timeline).
- Creative sprint multiplier is capped at 11× (forum report); separate player-speed cap reports of 3× exist. — [UE forum: Player Speed Capped at 3x](https://forums.unrealengine.com/t/player-speed-capped-at-3x/2677361); [UE forum: sprint multiplier lag](https://forums.unrealengine.com/t/movement-bug-sprinting-is-extremely-laggy-when-you-have-increased-the-sprinting-speed-multiplier/1530131)
- Movement Modulator device: single Speed multiplier (default 1.5; 1.0 = no effect; <1 slows), Infinite Duration / Effect Duration, Apply Impulse. — [Using Movement Modulator devices](https://dev.epicgames.com/documentation/en-us/fortnite/using-movement-modulator-devices-in-fortnite-creative)

### Inferences
- Speed ladder for reimplementation (estimated, derived from the measured 5.48/6.47 m/s and the ×1.3–1.4 tactical multiplier): crouch ≈ 2.5–3.5 m/s; backpedal ≈ JogSpeed (≈ 4–4.5 m/s, i.e. ~0.75–0.85 of run) ; strafe ≈ RunSpeed × SidewaysSpeedModifier (~0.85–0.95); run ≈ 5.5 m/s; sprint (default, "always sprinting forward") ≈ 6.5 m/s; tactical-sprint burst (Ch4 style) ≈ 6.5 × 1.3 ≈ 8.4 m/s. Treat all but run/sprint as estimates.
- Because Ch5 defines forward movement as "sprinting/running by default", the default experience is effectively auto-run-fast forward with slower back/side movement; the stamina-gated burst is the extra tier.
- Shooting/reloading slow you via a multiplier rather than forcing a separate state; ADS/targeting likely similar (no explicit "targeting multiplier" field was found).

### Gaps
- No datamined absolute uu/s for walk/jog/run/sprint/crouch/ADS defaults found. Likely obtainable via FModel on game files or by opening a UEFN Player Movement device and pressing "Restore Defaults" / viewing preset values in-editor.
- Exact Backward/Sideways modifiers and the Shooting/Reloading multipliers' default values: not found.
- Speed penalty while carrying objects/teammates (e.g. carry-a-downed-teammate) not found.

## 2. Acceleration, braking, friction, momentum

### Takeaway
Fortnite uses standard UE CMC-style parameters (Maximum Acceleration, Ground Friction, Braking Friction Factor, a separate SprintAcceleration), all overridable in UEFN, but no published defaults. Feel is snappy (near-instant start/stop on foot); momentum is mostly preserved only in air and slides.

### Cited Findings
- Player Movement device: "Maximum Acceleration — rate of change of velocity for all movement modes unless a mode overrides it"; "Braking Friction Factor — multiplier applied to the braking friction of each mode"; "Ground Friction — higher values allow quicker direction changes". — [Player Movement devices](https://dev.epicgames.com/documentation/en-us/fortnite/using-player-movement-devices)
- Separate `SprintAcceleration` field exists on the sprint component. — [fort_sprint_component](https://dev.epicgames.com/documentation/fortnite/verse-api/fortnitedotcom/characters/fort_sprint_component)
- UE CMC semantics: BrakingDecelerationWalking is "Deceleration when walking and not applying acceleration… a constant opposing force that directly lowers velocity by a constant value." — [UE 4.26 CMC API](https://docs.unrealengine.com/4.26/en-US/API/Runtime/Engine/GameFramework/UCharacterMovementComponent/); [ArchVis CMC Python API](https://docs.unrealengine.com/PythonAPI/class/ArchVisCharMovementComponent.html)
- A UE tutorial's comparison setup (explicitly *not* defaults) uses MaxAcceleration 2048, BrakingDecelerationWalking 2000, GroundFriction 8, JumpZVelocity 700, AirControl 0.2. — [uhiyama-lab CMC guide](https://uhiyama-lab.com/en/notes/ue/character-movement-component-guide/)

### Inferences
- Engine-default CMC values (recalled from UE source, **not verified this session**): MaxWalkSpeed 600, MaxWalkSpeedCrouched 300, MaxAcceleration 2048 cm/s², BrakingDecelerationWalking 2048, GroundFriction 8, BrakingFrictionFactor 2, JumpZVelocity 420, AirControl 0.05, GravityScale 1 (−980 cm/s²), MaxStepHeight 45 cm, WalkableFloorAngle ≈ 44.77°. With accel 2048 cm/s² and run 550 cm/s, 0→full ≈ 0.27 s — a reasonable Fortnite-like starting point. Fortnite feels snappier on stops than raw CMC; a browser reimplementation should use high braking (≈2000–4000 cm/s²) and high ground friction (8+) for near-instant direction reversal.

### Gaps
- Fortnite's actual MaxAcceleration/braking values; measured time-to-top-speed. No source found.

## 3. Sprint behaviour, stamina (Energy), and cancels

### Takeaway
Since Chapter 4-era changes, regular sprint is on by default (forward = sprint) and holstering happens while sprinting; the Shift/L3 input triggers a stamina-limited tactical sprint (energy bar above shield). Ch5 S1 briefly shortened sprint duration/slowed recharge, then 28.10 restored Ch4 values.

### Cited Findings
- Sprint: hold Left Shift; "Held items are holstered while sprinting"; jumping while sprinting gives greater height and distance; sprint time tracked by an Energy bar above the shield bar that refills over time, is hidden when not sprinting, and sprint stops when it runs out. — [Player movements in Fortnite Creative](https://dev.epicgames.com/documentation/en-us/fortnite/player-movements-in-fortnite-creative)
- Energy knobs: Energy Max, Energy Recharge Delay, Energy Recharge Per Second, Energy Cost on Sprinting (per second), Energy Cost on Jumping, Pause Energy Cost on Falling, Stop Energy Regen on Paused (during falling or sliding). — [Player Movement devices](https://dev.epicgames.com/documentation/en-us/fortnite/using-player-movement-devices)
- Tactical sprint control: Left Shift (PC) / L3 on consoles; "when Fortnite changed regular sprinting to be on by default, a lot of players unbound the sprint key"; meter empties → back to normal run; refills "within a couple of seconds". — [GGRecon tactical sprint guide](https://ggrecon.com/guides/fortnite-how-to-tactical-sprint-and-mantle); [Sportskeeda (Ch3 S2 origin)](https://sportskeeda.com/fortnite/how-use-tactical-sprint-fortnite-chapter-3-season-2)
- Ch5 S1: a Reddit player claimed stamina ran out in ~1 s; energy took 1 s longer to refill than Ch4; both reverted in 28.10. — [Charlie Intel](https://charlieintel.com/fortnite/fortnite-movement-nerfs-make-players-feel-like-theyre-running-in-mud-299890)
- Tactical Sprint Jump Multiplier increases jump velocity at peak tactical sprint. — [Player Movement devices](https://dev.epicgames.com/documentation/en-us/fortnite/using-player-movement-devices)

### Inferences
- Tactical sprint was introduced in **Chapter 3 Season 2** (Sportskeeda title), not Ch4 S1 as the assignment assumed; mantling also dates to Ch3 S2 (GGRecon guide covers both together).
- Since items holster during sprint, firing/ADS/reload necessarily exits sprint (to draw weapon). Implement: any fire/ADS/reload/build input → exit sprint, brief draw delay.
- Suggested reimplementation: energy 100, tactical sprint drain such that bar lasts ~3–5 s, recharge delay ~1 s, full refill ~2–3 s (estimates consistent with "couple of seconds").

### Gaps
- Exact Energy Max, drain/sec, recharge delay/rate defaults; whether the tactical multiplier ramps (doc wording "at its highest speed" implies a ramp up/decay curve).

## 4. Sliding

### Takeaway
Crouch while running/sprinting starts a slide lasting "several seconds"; flat-ground slide speed ≈ run speed; downhill accelerates with slope; sprint or jump ends it; slide-off-a-ledge-jump gives a boosted jump.

### Cited Findings
- Hold Left Ctrl while running; holding it while sprinting starts a slide automatically; slides last "several seconds"; sprinting or jumping ends a slide early; downhill steeper = faster; on flat ground slide speed equals normal running speed. — [Player movements in Fortnite Creative](https://dev.epicgames.com/documentation/en-us/fortnite/player-movements-in-fortnite-creative)
- Slide Kick: sliding into opponents/destructibles damages and knocks back. Boosted Jump: sprint, slide down an incline, press jump at the ledge for extra lift. — [same](https://dev.epicgames.com/documentation/en-us/fortnite/player-movements-in-fortnite-creative)
- Knobs: Sliding Maximum Forward Speed; Sliding Dash Duration (max duration of the slide dash); Boosted Jump Vertical/Horizontal Velocity. — [Player Movement devices](https://dev.epicgames.com/documentation/en-us/fortnite/using-player-movement-devices)

### Inferences
- Structure: initial "slide dash" (short burst) → friction-based slide with gravity-along-slope acceleration, clamped at Sliding Maximum Forward Speed; energy regen pauses during slide per the "Stop Energy Regen on Paused" flag.

### Gaps
- Numeric slide dash speed/duration, friction, max slide speed.

## 5. Mantling, hurdling, wall-kick, wall-scramble, roll landing (Ch5 parkour)

### Takeaway
Mantling (from Ch3 S2) auto-climbs ledges above a minimum height; hurdling vaults low obstacles/windows with jump; Ch5-era additions include wall kick, wall scramble (2+ stories), roll landing (anti-fall-damage), shoulder bash through doors, slide kick.

### Cited Findings
- Mantling can cancel a fall: mantling mid-fall before reaching 50% of max fall damage stops the fall with zero damage; past the 50% cutoff the mantle fails and damage applies. — [Player movements in Fortnite Creative](https://dev.epicgames.com/documentation/en-us/fortnite/player-movements-in-fortnite-creative)
- Mantling knobs: Allow Mantling; Mantling Minimal Ledge Height; Mantling Minimal Ledge Height in Water. Hurdling knobs: Allow Hurdling; Allow Hurdling Over Jumpable Objects (default On); Auto Hurdling. — [Player Movement devices](https://dev.epicgames.com/documentation/en-us/fortnite/using-player-movement-devices)
- Hurdling leak (Sept 2023, datamined, cm): initial forward push distance 100→140; manual forward push 140→180; **max floor height 182→200 cm**; end forward push 200→155. — [DBLTAP](https://www.dbltap.com/posts/leak-tactical-sprint-nerfed-in-fortnite-chapter-5-01h9nt6s6dkp)
- Ch5 S1 added hurdling through windows and an extra climb on player-built structures. — [GGRecon](https://www.ggrecon.com/guides/fortnite-movement-changes-chapter-5-season-1-explained/)
- Wall Kick: while sprinting, jump onto a wall then jump again to kick off; alternate between two walls to climb. Wall Scramble: climb to an open window/ledge two stories or more by repeated jump presses. Roll Landing: press/hold jump just before landing; avoids lethal damage from falls higher than one story and helps regain stamina. Shoulder Bash: breaks doors while sprinting/sliding/roll-landing, knocks back without damage, one door per sprint. — [Player movements in Fortnite Creative](https://dev.epicgames.com/documentation/en-us/fortnite/player-movements-in-fortnite-creative)

### Inferences
- Hurdle ceiling ≈ 2.0 m obstacles (post-leak); mantle reach is above that (handles ledges you "couldn't otherwise reach" — roof edges, a build wall height). Estimate mantle max ≈ 2.5–3 m above feet.
- Wall-kick/scramble/roll-landing are a 2025-era "parkour" set (Creative docs); confirm their BR availability per season.

### Gaps
- Mantle max reach and timing (animation length); exact season wall-kick/scramble/roll landing shipped in BR.

## 6. Jumping, gravity, air control

### Takeaway
Jump is CMC-style (Jump Velocity + Jump Maximum Time for variable hold), with Air Control 0–1, sprint/tactical-sprint jump boosts, and Jump Fatigue (repeated jumps reduce height). No official numbers.

### Cited Findings
- Jump Maximum Time ("how long the jump button can be held to extend a jump"), Jump Velocity (initial vertical velocity), Energy Cost on Jumping, Air Control (0 none to 1 full control at max walk speed). — [Player Movement devices](https://dev.epicgames.com/documentation/en-us/fortnite/using-player-movement-devices)
- Island settings: Gravity (Normal, Low, Very Low, High, Very High); Jump Fatigue On/Off ("Determines whether continuous jumping sets a penalty to jump height"); Locomotion Preset Current BR / Current Ballistic / Custom. — [Player settings in Fortnite Creative](https://dev.epicgames.com/documentation/en-us/fortnite/player-settings-in-fortnite-creative); [Island settings in UEFN](https://dev.epicgames.com/documentation/en-us/uefn/island-settings-in-unreal-editor-for-fortnite)
- UE: max jump height computed from JumpZVelocity and gravity (h = v²/2g), ignoring hold time. — [UE CMC Python API](https://dev.epicgames.com/documentation/en-us/unreal-engine/python-api/class/CharacterMovementComponent)

### Inferences
- Fortnite's standing jump clears roughly one build-floor ramp step / a ~1.2–1.5 m obstacle (community common knowledge, unsourced). If gravity ≈ −980×~1.5–2 cm/s² (snappy UE shooter style), a ~1.3 m apex needs v ≈ 620–720 cm/s. Estimate only.

### Gaps
- Jump Z velocity, gravity scale, coyote time, landing recovery: no sources found.

## 7. Fall damage

### Takeaway
Classic rule: falls up to ~3 stories safe; ~6–7 stories lethal; jumping off adds damage. Epic later switched to a velocity-based formula; in v40.40 (May 2026) non-ranked BR/Zero Build removed lethal falls (shields stripped, HP→1, recovery animation), Ranked unchanged.

### Cited Findings
- No damage from up to three floors; seven stories = instant death; community chart: six walls ≈ 99 damage; jumping off adds damage at low heights vs walking off. — summarized in search results of [The Spike](https://www.thespike.gg/fortnite/beginner-guides/fall-damage-fortnite), [mein-mmo](https://mein-mmo.de/en/how-to-avoid-fall-damage-and-thereby-embarrassing-deaths-in-fortnite,281712), [Dexerto chart article](https://dexerto.com/fortnite/reddit-user-makes-charts-showing-fall-damages-taken-from-jumping-and-walking-off-different-heights-in-fortnite-115583) (article now 404)
- Epic: "The new formula uses velocity (as opposed to fall height), and we probably made it a bit too aggressive." — via [Kotaku](https://kotaku.com/fortnite-just-made-a-massive-change-to-fall-damage-and-players-arent-sure-about-it-2000696079)
- v40.40: lethal fall damage removed from non-ranked BR/ZB; shields removed, HP to 1, recovery animation; Ranked keeps lethal falls (>3 stories). — [Beebom](https://beebom.com/did-fortnite-remove-fall-damage/); [GamesRadar](https://www.gamesradar.com/games/fortnite/fortnites-most-embarrassing-cause-of-death-has-been-removed-but-epic-games-has-managed-to-balance-it-shockingly-well/)
- Creative Fall Damage Type: Thresholds or Linear. — [Player settings](https://dev.epicgames.com/documentation/en-us/fortnite/player-settings-in-fortnite-creative)

### Inferences
- A Fortnite build floor/wall is 384 cm tall (common community knowledge, unsourced here) → safe ≈ 11.5 m, lethal (100 HP + jump) ≈ 23–27 m. Use velocity thresholds equivalent to these heights.

### Gaps
- Exact velocity thresholds/formula; terminal velocity on foot.

## 8. Swimming

### Takeaway
Swimming has its own acceleration, normal max speed, and sprint max speed; mantling has a separate min ledge height in water. No numbers found.

### Cited Findings
- Swimming Maximum Acceleration, Swimming Maximum Speed, Swimming Maximum Sprinting Speed. — [Player Movement devices](https://dev.epicgames.com/documentation/en-us/fortnite/using-player-movement-devices)

### Gaps
- Numeric swim speeds.

## 9. Rotation / orientation

### Takeaway
No official doc describes Fortnite's orientation mode. The movement API's separate forward/backward/sideways speeds show the character keeps facing camera yaw when strafing or backpedalling (controller-yaw orientation), not movement direction.

### Cited Findings
- Distinct BackwardSpeedModifier/SidewaysSpeedModifier and "forward movement is considered running", i.e. speed depends on input direction relative to the facing. — [fort_locomotion_component](https://dev.epicgames.com/documentation/fortnite/verse-api/fortnitedotcom/characters/fort_locomotion_component)
- Ch5 S1 changed animations and "faster movement when going forwards or backwards"; v28.01.01 reduced camera movement and altered the sprint-start view. — [GGRecon](https://www.ggrecon.com/guides/fortnite-movement-changes-chapter-5-season-1-explained/); [TechRadar](https://techradar.com/gaming/consoles-pc/fortnite-players-rejoice-running-speed-has-been-increased-in-the-latest-update)

### Inferences
- Implement as `bUseControllerRotationYaw`-style: the body yaw follows camera yaw (smoothed) on foot, in build/edit, and while aiming. Run 8-way directional blendspace animations. Freelook (camera orbit without turning the character) is a separate input (alt-look while skydiving/gliding). Possible exception: while sprinting the body may face movement direction. Not sourced, so verify by watching gameplay.

### Gaps
- No official or datamined source for orientation flags, rotation rate, or freelook rules.

## 10. Capsule, step height, walkable slope

### Takeaway
No source found.

### Cited Findings
- (none found)

### Inferences
- UE engine defaults (unverified): capsule radius 34 cm, half-height 88 cm (template character); MaxStepHeight 45 cm; WalkableFloorAngle ≈ 44.77°. Fortnite ramps are 45° (384 cm rise over 384 cm run), so walkable angle must be ≥ 45° in Fortnite.

### Gaps
- Fortnite's actual capsule dimensions and step height.

## 11. UEFN / Creative exposure (summary)

### Takeaway
Player Movement device + Island Settings > Player > Locomotion expose nearly every locomotion parameter, defaulting to "Don't Override" (= BR preset). Opening a UEFN island and reading the preset is the fastest way to extract real numbers.

### Cited Findings
- Device categories: General, Walking, Jumping, Sprinting, Crouching, Sliding, Swimming, Gliding, Skydiving, DBNO, Mantling, Hurdling, Boost Jumping, Energy; Priority; Movement Setting Preset Current BR / Current Ballistic; skydive/glide lateral friction, lateral speed, glide terminal velocity. — [Player Movement devices](https://dev.epicgames.com/documentation/en-us/fortnite/using-player-movement-devices)
- Each movement (mantling, hurdling, sprinting, sliding, slide kick, shoulder bash, boosted jump, roll landing, wall kick, wall scramble) has an Allow toggle under Island Settings > Player > Locomotion. — [Player movements in Fortnite Creative](https://dev.epicgames.com/documentation/en-us/fortnite/player-movements-in-fortnite-creative)
- Verse NPC/navigatable movement speed multiplier is clamped 0.5–2. — [Verse SetMovementSpeedMultiplier](https://dev.epicgames.com/documentation/fortnite/verse-api/fortnitedotcom/ai/navigatable/setmovementspeedmultiplier)
- Forum report: player speed limit dropped after Chapter 5. — [UE forum](https://forums.unrealengine.com/t/player-speed-limit-has-dropped-severely-since-chapter-5/2562856)

### Gaps
- Published default values: none, because every field shows "Don't Override".
