# Fortnite Battle Royale: Melee (Pickaxe and Melee Weapons) and Default Input Mappings

Research date: 2026-12-21 (the current live build is roughly v44.x, Chapter 7). Most mechanical numbers come from the Fortnite Wiki (fortnite.fandom.com). Its pages blocked direct fetching, so I read their wikitext through the MediaWiki API, e.g. `api.php?action=parse&page=Kinetic_Blade&prop=wikitext`. The wiki is community-maintained and usually cites in-game and datamined values. Epic's official help pages (epicgames.com/help) were behind a JS/Cloudflare challenge and could not be read. **No Epic primary source was available for any default binding.** Confidence is flagged throughout.

## (A1) Harvesting tool / Pickaxe: swing, timing, damage, hit detection, weak points

### Takeaway
The pickaxe is a deliberately weak, uniform melee tool. It does 20 damage to players (raised from 10 in v6.30), cannot headshot, and attacks at about 1 swing/s (wiki "attack speed 1", "DPS 20"). It does 50 to world objects and 75 to player builds. Its signature mechanic is the **Weak Point**: after the first hit on a structure, a moving marker appears on it. Hitting that marker with the crosshair doubles damage, and consecutive weak-point hits chain, with a rising musical-scale sound. No public source gives the trace method, range in metres, or combo/animation logic.

### Cited Findings
- Current stats from the infobox: Damage 20, DPS 20, Attack Speed 1, structure damage "50 / 100 (World)" and "75 (150) (Player-Built)". Rarity is internally Common and the pickaxe is not affected by the cosmetic's rarity. — [Fortnite Wiki: Pickaxe (Weapon)](https://fortnite.fandom.com/wiki/Pickaxe_(Weapon))
- "Pickaxes deal 20 Damage per hit and are incapable of landing headshots." — [Fortnite Wiki: Pickaxe (Weapon)](https://fortnite.fandom.com/wiki/Pickaxe_(Weapon))
- History: v1.6 (BR launch, Sept 2017) did 10 to players, 50 to environment (with crits), 50 to opponent structures and 25 to friendly structures. **v5.10** raised player-built structure damage from 50 to 75. **v6.30** raised player damage from 10 to 20. v25.00 (Ch4 S3) added new sounds for consecutive weak-point hits. — [Fortnite Wiki: Pickaxe (Weapon)](https://fortnite.fandom.com/wiki/Pickaxe_(Weapon))
- The pickaxe cannot be dropped, is given automatically, and "does not take up an inventory slot, as it has its own." — [Fortnite Wiki: Pickaxe (Weapon)](https://fortnite.fandom.com/wiki/Pickaxe_(Weapon))
- Weak spot: "When a player strikes a structure, for their second attack, a circle indicator will be present, and hitting this indicator inflicts double damage per hit… After each consecutive hit, the indicator moves around the structure. This indicator is not related to a specific surface, as moving around a structure and hitting the same indicator continues the chain of critical hits." — [Fortnite Wiki: Pickaxe (Weapon)](https://fortnite.fandom.com/wiki/Pickaxe_(Weapon))
- Weak Points look like a red dot inside a blue circle. They appear only from harvesting-tool hits, "disappear after a few seconds", and give 100 instead of 50 damage. They don't appear on one-hit objects. You hit one by having the **crosshair** on it when the swing lands (suggesting a camera-aimed hit test). Consecutive hits play an ascending musical scale (8 distinct sounds) and can grant XP. — [Fortnite Wiki: Weak Points](https://fortnite.fandom.com/wiki/Weak_Points)
- Zero Build: "Equipping the Pickaxe grants infinite stamina when active". The pickaxe is the "run" item in ZB. — [Fortnite Wiki: Zero Build](https://fortnite.fandom.com/wiki/Zero_Build)
- A third-party guide repeats the 75 base / 150 weak-point figures for player builds. — [SI Videogames: weak points](https://videogames.si.com/guides/fortnite-weak-points)
- Trivia: the Star Wand and AC/DC pickaxes once had a bug that made them do 56 damage with a 1.5x headshot multiplier. It was "the only time a Pickaxe could apply critical hits against players". This implies all cosmetic pickaxes share one damage profile, and only the animation differs. — [Fortnite Wiki: Pickaxe (Weapon)](https://fortnite.fandom.com/wiki/Pickaxe_(Weapon))
- Cosmetic pickaxe subtypes exist (Classic, Dual-Wield, Spinner, Single-Hand, Fist), each with its own animation set. — [Fortnite Wiki: Pickaxes (cosmetic)](https://fortnite.fandom.com/wiki/Harvesting_Tool)
- A Sportskeeda article looked into claims that the Leviathan Axe swings faster than others ("pay-to-win"). This suggests the community perceives per-cosmetic animation timing differences. I did not read the article's conclusion. — [Sportskeeda](https://sportskeeda.com/fortnite/news-is-leviathan-pickaxe-faster-fortnite-pay-to-win)

### Inferences
- About 1.0 s per swing with 20 damage means roughly 10 s to kill a 100 HP / 100 shield player. The pickaxe is a utility and finisher tool, not a duelling weapon. Ammo-free finishing of downed (DBNO) players is a stated use ([wiki strategy section](https://fortnite.fandom.com/wiki/Pickaxe_(Weapon))).
- The weak-point mechanic adds a skill/timing layer to a repetitive action: move the aim to the marker between swings to keep a chain. It costs little to build (spawn a decal/target at a random point on the hit mesh, check the crosshair trace against it) and is worth borrowing for gathering in our game.
- Damage is cosmetic-agnostic, so the gameplay timing must be fixed in data while animations vary per cosmetic. Any animation-driven hit timing then needs normalising, which explains the "is X pickaxe faster" controversies.
- Holding fire auto-repeats swings. This is widely known player behaviour, but I found no citation, so treat it as unverified.

### Gaps
- Exact swing interval in seconds, hit-frame timing, and whether the combo alternates left/right animations: **no source found**. "Attack speed 1" is the wiki's number and its unit is ambiguous (most likely swings/s).
- Hit detection method (camera line trace vs. sweep from the character) and range in metres: **no public source found**. The weak-point mechanic needing the crosshair on the marker suggests a camera-forward trace.
- Movement while swinging: no source. (From gameplay memory, players move and jump freely while swinging, with no root motion. Unverified.)
- Weak-point lifetime ("a few seconds") has no exact number.

## (A2) Melee weapons as design references (swords, hammers, spears, combos, dashes, blocks)

### Takeaway
Fortnite melee weapons share a template: **primary = light combo** (hold-to-auto-chain, usually 2–7 hits with a heavier finisher that knocks back), **secondary/ADS = special** (dash, charged smash, block, grapple or thrown spear) **on a charge/cooldown system** (commonly 3 charges at about 10 s each), plus a **passive mobility perk** while held (faster sprint, lower stamina drain, higher jump, no fall damage). Since Ch6 many also have **durability** (100–300) that drains per hit and per ability. Damage per hit is 20–60, with finishers and specials at 50–150.

### Cited Findings
**Kinetic Blade (katana): Ch4 S2, v24.00, 10 Mar 2023; back in Ch6 S1 and Ch7 S2**
- Knockback Slash (primary): "two quick slashes, each dealing 35 damage. The second slash knocks opponents back". In midair, the second slash is held until landing. Structure damage is 75 x2 (150 x2 in midair). — [Fortnite Wiki: Kinetic Blade](https://fortnite.fandom.com/wiki/Kinetic_Blade)
- Dash Attack: "charges the attack for 1 second, then dashes forward, dealing 60 damage". It holds 3 charges with a "10 seconds for each" cooldown (Rare 2 / Epic 3 / Legendary 4 charges by rarity). Dashing negates fall damage. Strategy note: "The Dash Attack has a startup lag, which leaves you vulnerable." Durability 200 since v33.11. Internal name "Katana". Vaulted 24 May 2023 for an exploit and 18 May 2026 for a movement bug. — [Fortnite Wiki: Kinetic Blade](https://fortnite.fandom.com/wiki/Kinetic_Blade)
- Third-party figures match: 60 dash damage, 3 charges at 10 s each, 35 per slash. One guide claims the dash travels up to about 40 m (unverified). — [GameSpot](https://www.gamespot.com/articles/fortnite-where-to-get-a-kinetic-blade-and-how-it-works/1100-6512206/), [GGRecon](https://ggrecon.com/guides/fortnite-travel-distance-kinetic-blade-dash-attack)

**Typhoon Blade (katana): Ch6 S1, v33.00, 1 Dec 2024**
- Attack: a single slash per press. "Holding the trigger button makes the player execute a combo of 7 slashes", 28 each with a final hit of 50, totalling 218. Fire rate 1.6, DPS 48. Damage went from 30 to 28 and structure damage from 50 to 44 in v33.20 (24 Jan 2025). — [Fortnite Wiki: Typhoon Blade](https://fortnite.fandom.com/wiki/Typhoon_Blade)
- Falling Strike: in the air, the attack charges a 1 s slam and then falls fast for 70 damage. — same source
- Cyclone Slash: the player "remains still for a few seconds" (wind-up), then slashes sideways for 90 damage and knocks enemies about 30 m. Cooldown 9 s (Epic) / 6.5 s (Mythic). — same source
- Passive: faster sprint and slower stamina drain while held. Wind Leap: jump while sprinting for a higher jump with no fall damage. Air Dash: jump again in the air. Durability 200/300 drains 1 per hit, 10 per Cyclone, 1.5/s while the sprint passive is active. — same source

**The Kneecapper (bat/club, a mace analogue): Ch6 S2, v34.00, 21 Feb 2025**
- Press = single swing. Hold = 4-hit combo of 30/35/20x2/55 (total 160), with about 10 m knockback on the finisher. In the air the combo is 2 hits.
- Charged Smash on the aim button: hold to store up to 2 charges, release to swing. Damage/knockback scales 60/25 m to 75/35 m to 90/45 m. Sprint passive plus a higher sprint-jump with no fall damage. Durability 200. — [Fortnite Wiki: The Kneecapper](https://fortnite.fandom.com/wiki/The_Kneecapper)

**Shockwave Hammer: Ch4 S1, v23.00, Dec 2022**
- Fire = ground slam that sends a shockwave (3.9 tile radius). It does 75 (Close Slam 125) and 500/800 structure damage and launches targets. Attack speed 1.07.
- Secondary = a bounce into the air with no fall damage. Hold to chain bounces. 3 charges with a 20 s recharge each (went from 15 s to 20 s on 9 Dec 2022, and from 4 charges to 3 in v23.10). — [Fortnite Wiki: Shockwave Hammer](https://fortnite.fandom.com/wiki/Shockwave_Hammer)
- A leaked Ch3 S3 dev build had a "Shockwave Mace" with separate Swing (0.5) and Slam (0.25) attack speeds and a charge ability. It shows Epic prototyped a swing+slam mace. — same source (leak, low confidence)

**Lightsabers: Ch2 S1, v11.30, Dec 2019; Jedi Padawan/Sith versions in Ch4 S2, v24.30**
- Fixed combo string: 2 swings at 45, then 3 spins at 25, then a slam for 150 (original). The Padawan version is 40/40, 20x3, then 150 with structure damage 200/75/300. Attack speed listed as "0.566667 Seconds". — [Fortnite Wiki: Lightsaber](https://fortnite.fandom.com/wiki/Lightsaber), [Jedi Padawan Lightsaber](https://fortnite.fandom.com/wiki/Jedi_Padawan_Lightsaber)
- **Block**: "Holding the aim down sight button will negate all types of damage except explosive… This will negate roughly 30 shots, before being put on a three second cooldown." Block is frontal only ("vulnerable to attacks from other angles"). Padawan version: jumping while blocking does a dodge roll (not in midair). — same sources

**Infinity Blade: S7, v7.01, Dec 2018**
- 75 per swing ("Repeatedly pressing this allows for multiple quick attacks"), fire rate 1.5, leap attack 25. The holder gets 200 HP/200 shield, +1 HP/s, +50 on elimination, and 1.3x move speed. It can't be held with other items. Vaulted within 3 days. — [Fortnite Wiki: Infinity Blade](https://fortnite.fandom.com/wiki/Infinity_Blade)
- Reforged Infinity Blade (Ch7 S2, v40.30, May 2026): swing/leap/air slam started at 90/110/110 and were raised to 125 each on 11 May 2026. ADS = forward launch that destroys structures in its path. 1.3x speed, sprint multiplier 1.25x. — [Fortnite Wiki: Reforged Infinity Blade](https://fortnite.fandom.com/wiki/Reforged_Infinity_Blade)

**Other combo-melee references (Ch5–Ch7)**
- Leonardo's Katanas (Ch5 S1, v28.20, Feb 2024): hold attack for a barrage of 40/40 openers, 30 combo hits, and a 60 finisher. Air dash (85), air attack/ground slam (70 with knockback), passive double jump. 3 charges at 10 s. — [Fortnite Wiki: Leonardo's Katanas](https://fortnite.fandom.com/wiki/Leonardo%27s_Katanas)
- Chains of Hades (Ch5 S2): 3-hit cycle of 55/55/80 with knockback on the 3rd. Secondary = chain pull, 60 damage, which also pulls items. — [Fortnite Wiki: Chains of Hades](https://fortnite.fandom.com/wiki/Chains_of_Hades)
- Grapple Blade (Ch5 S1): slash 40 then 30 (the second press does a bit less) with a small forward step for reach. Air slash is a 360° hit "not rigged to an animation; it is instantaneous". ADS = grapple with 4 charges at 13 s. — [Fortnite Wiki: Grapple Blade](https://fortnite.fandom.com/wiki/Grapple_Blade)
- Sub-Zero's Kombat Kit (Ch6 S2): 4-part combo 40/40/30x2/50, launcher finisher about 15 m forward and 4 m up. **Context-sensitive variants**: attack in midair = air kick (40), attack while crouching = command uppercut (50). Ice Slide dash 25 m with 3 charges at 10 s. — [Fortnite Wiki: Sub-Zero's Kombat Kit](https://fortnite.fandom.com/wiki/Sub-Zero%27s_Kombat_Kit)
- Scorpion's Kombat Kit (Ch6 S2, v34.21) is a **spear reference**. Combo 40/40/15x4/50 (Epic). **Throw Spear** grabs and pulls enemies from up to 33 m for 40 damage, with a 0.8 s cooldown. — [Fortnite Wiki: Scorpion's Kombat Kit](https://fortnite.fandom.com/wiki/Scorpion%27s_Kombat_Kit)
- Sideways Scythe (Ch2 S8): fire rate 2.0. "Players can chain together attacks to attack more quickly." Alt-fire is a forward sprint-dash that auto-attacks on contact (5 s cooldown). Jump/smash attack (5 s cooldown). — [Fortnite Wiki: Sideways Scythe](https://fortnite.fandom.com/wiki/Sideways_Scythe)
- Forsaken Vow Blade (Ch7 S1, v39.00, Nov 2025): 35 per hit, midair downward strike 70 (no fall damage), charged "Vengeance Dash" 35 with knockback, 3 charges at 10 s, durability. — [Fortnite Wiki: Forsaken Vow Blade](https://fortnite.fandom.com/wiki/Forsaken_Vow_Blade)
- The full melee list also includes the Predator Claw, Thor's Stormbreaker, Wolverine's Claws, Shuri's Black Panther Claws, Chainsaw, Donatello's Staff, Raphael's Sai, Michelangelo's Nunchaku, Rumi's Empowered Sword, Dual Zangetsu and Lucille. Creative has a **Melee Designer** device for custom Basic Sword/Basic Hammer (Ch3 S3). — [Fortnite Wiki: Melee Weapons](https://fortnite.fandom.com/wiki/Melee_Weapons)

### Inferences
- A repeated input pattern for weapon design: **tap = single attack; hold = auto-chain the full combo** (Typhoon, Kneecapper, Kombat Kits, Leonardo). The last hit is a heavier knockback finisher. Context changes the attack: airborne gives an air variant or plunge (Kinetic, Typhoon, Kneecapper, Forsaken Vow), crouched gives an uppercut (Kombat Kits).
- **Aim button = heavy/special** (block, charged smash, dash, grapple, launch). Light attack goes on Fire. This maps cleanly onto our sword (light combo / block), spear (thrust combo / throw-pull on alt) and mace (combo / hold-to-charge smash) designs.
- Specials consistently use **wind-up + charges + per-charge recharge** (about 1 s wind-up, 3 charges, about 10 s each). Wind-ups are deliberate counterplay windows (wiki strategy notes repeatedly mention vulnerability during startup).
- Combo damage totals cluster at 160–230 per full string, which is about one full HP+shield bar.
- The Lightsaber block design is a capacity meter (about 30 shots) plus a 3 s break cooldown and frontal-only coverage. It is a simple, readable block model.

### Gaps
- Per-hit frame timings, hitbox shapes/ranges and combo reset windows are not public, except "fire rate"/"attack speed" numbers whose units the wiki does not define consistently (rates vs. seconds).
- No "Nemesis sword" was found in the wiki's melee list.

## (B1) PC keyboard & mouse default bindings

### Takeaway
High-confidence core defaults: **WASD, Space jump, Left Shift sprint, Left Ctrl crouch (tap)/slide (hold), = auto-run, LMB fire, RMB target/ADS, R reload (and rotate in build), E use/interact, G edit, M map, B emote, Enter chat, mouse wheel cycles slots**.

Building defaults are **inconsistent across sources**. The classic Chapter 1 defaults are F1–F5 = Wall/Floor/Stairs/Roof/Trap, 1 = harvesting tool, 2–6 = weapon slots, Q = switch quickbar (combat/build). Several 2025–26 SEO guides instead list Z/X/C/V for build pieces and 1–5 for weapons. I could not verify the current defaults against an Epic source. Treat building and harvest keys as **low confidence**.

### Cited Findings
- Fortnite Wiki "Controls" (old, partly Save the World): Move WASD; Jump Space; Fire/Melee LMB; Target RMB; **Reload/Rotate R**; Use/Interact E; Building Edit **G**; Repair/Upgrade F; Sprint Left Shift; Change Building Material RMB; Reset Building Edit RMB; Weapon Slot 1–4 = 1–4; Gadget 5–6; **Building Slot 1–4 = F1–F4; Trap F5**; **Switch Quickbar Q**; Slot Up/Down = mouse wheel; Chat Enter; Spot Target MMB; Toggle Map M; Toggle Inventory I; Cursor Mode Left Alt. (Some STW-only rows: ability slots Z/X/C, Trap Picker T.) — [Fortnite Wiki: Controls](https://fortnite.fandom.com/wiki/Controls)
- Sportskeeda's default list (search snippet): Harvest Tool = **1**, Weapon Slots 1–5 = **2–6**, Wall/Floor/Stairs/Roof/Trap = **F1–F5**, Reset Building Edit = RMB. ProGameGuides (2024) shows the same F1–F5 and 1–6 rows under "default PC controls". — [Sportskeeda](https://sportskeeda.com/esports/fortnite-pc-controls-keybind-keyboard-control-guide), [ProGameGuides](https://progameguides.com/fortnite/fortnite-best-keybinds-guide/) (pages blocked; content seen only via search snippet)
- An older Gamepedia screenshot of v5.10 defaults: LMB "Swing (melee), fire", RMB target/focus, R reload. — [Gamepedia v5.10 defaults image](https://fortnite.gamepedia.com/File:Battle_Royale_Defaults_on_5.10_(5_of_5).png) (via search snippet)
- OnlineGameCommands (revised Dec 2026; low quality, typos): Sprint Left Shift; **Auto Run = (alt Num Lock)**; **Crouch (tap)/Slide (hold) Left Ctrl**; **Force Jog Comma**; Fire LMB; Target RMB; Reload R; Use E; weapon slots 1–5; **Wall Z, Floor X, Stairs C, Roof V**, Place Building LMB; Rotate R; Change Material RMB; Edit G; Select Edit LMB; Reset Edit RMB; Ping/Place Marker MMB; Emote B; Switch Quickbar Q; Cursor Mode Left Alt; Map M; Inventory Tab; DBNO/Object carry F. — [OnlineGameCommands](https://www.onlinegamecommands.com/default-pc-fortnite-keyboard-keybinds/)
- Keymap.io (claims v44.10, Dec 2026; internally contradictory, e.g. F1 listed for both harvest tool and wall): Left Shift sprint (hold), = auto-run, Left Ctrl crouch "toggle by default; hold available in settings", Mantle = Space (automatic), Fire M1, ADS M2, R reload/rotate, E interact, weapon slots 1–5, Wall/Floor/Stairs/Roof/Trap = F1–F5, Edit G, Map M, Inventory I/Tab, Emote B, Ping Left Alt (unclear). — [Keymap.io](https://keymap.io/controls/fortnite/)
- UseTheKeyboard lists Z/X/C/V for Wall/Floor/Stairs/Roof. — [UseTheKeyboard](https://usethekeyboard.com/fortnite/) (search snippet)
- Epic's help article says only to view or change bindings in-game (Esc → Settings). — [Epic Help: change controls](https://www.epicgames.com/help/c-202300000001636/a202300000014546?lang=en-US) (search snippet; the page was not readable)
- The keyboard settings list includes these bindable actions: Sprint, Auto Run, Crouch, Target, Harvesting Tool, Crouch While Building, Crouch While Editing, Reset Building Edit, **Toggle Harvesting Tool**, Toggle Map, Toggle Inventory, plus per-vehicle bindings. Each action allows 2 binds. — [Fortnite Wiki: Settings](https://fortnite.fandom.com/wiki/Settings)
- Keyboard diagonal movement "is limited to 45 degrees by default, but can be changed in the game settings". Controller allows any direction (e.g. diagonal sprint). — [Fortnite Wiki: Movement](https://fortnite.fandom.com/wiki/Sprinting)

### Inferences
- The bindings themselves suggest the defaults changed. Chapter 1 used F1–F5 build keys and 1 = pickaxe, 2–6 = weapons. A later revision appears to use Z/X/C/V and weapons on 1–5 with a separate harvest key, possibly from Ch2/Ch3 when the "Harvesting Tool" action was split out. Not verified. For our purposes, the robust pattern is: **mouse = attack/aim; number row = inventory slots; one dedicated melee/tool key; a modal "build/quickbar" switch**.
- In-game settings separate a "Harvesting Tool" (equip) action from a "Toggle Harvesting Tool" action (Misc). So there are both direct-equip and toggle-back-to-last-weapon semantics.

### Gaps
- Authoritative current (Ch6/Ch7) PC defaults for build pieces, harvesting tool, ping and "Use Item"/healing could not be verified from Epic. The Epic help pages were blocked and the guides conflict.
- I found no source on a default for "swap to last weapon".

## (B2) Controller defaults (Builder Pro / Combat Pro / Old School / Quick Builder)

### Takeaway
Controller presets: **Old School, Quick Builder, Combat Pro, Builder Pro, Custom** (Epic help). **Builder Pro is described as the default in recent sources, but GameWith says Old School is the default.** This conflicts. Shared core, high confidence: **L3 sprint, R3 crouch (some sources), Cross/A jump, R2/RT fire, L2/LT aim, R1/L1 next/previous weapon, Square/X reload (tap) and interact (hold), Triangle/Y harvesting tool, Circle/B build-mode toggle and hold Circle/B to edit, D-pad for map/emote/inventory**. In Builder Pro build mode, triggers and bumpers each place a piece directly: RT wall, LT stairs, RB floor, LB roof (the Dot Esports listing; Keymap.io swaps LB/RB).

### Cited Findings
- Epic's help article lists the presets Old School, Quick Builder, Combat Pro, Builder Pro and Custom, under Settings → Controller Mapping → Apply. — [Epic Help: configure a controller](https://www.epicgames.com/help/en-US/c-202300000001636/c-202300000001721/how-to-configure-a-controller-in-fortnite-a202300000017260) (search snippet; the page was blocked), [Dot Esports](https://dotesports.com/fortnite/news/the-best-fortnite-controller-settings-and-sensitivity-configuration)
- Default preset: GameWith "says the Old School preset is the default for controller players"; Keymap.io labels Builder Pro "(default)". **Conflict, unresolved.** — [GameWith](https://gamewith.net/fortnite/article/show/73), [Keymap.io](https://keymap.io/controls/fortnite/)
- Builder Pro build pieces: "Stair Piece (select / place): L3 / LT; Roof Piece: L2 / LB; Wall Piece: R3 / RT; Floor Piece: R2 / RB." — [Dot Esports via search snippet](https://dotesports.com/fortnite/news/the-best-fortnite-controller-settings-and-sensitivity-configuration)
- Wiki Builder Pro (PS/Xbox, older): Move LS; **Sprint = press left stick**; Look RS; **Jump X/A**; **Interact = tap/hold Square/X**; **Combat Mode / Build Mode = Circle/B; Edit = Hold Circle/B**; Map = D-pad Up; Quick chat = D-pad Down; Inventory = touchpad/View; Repair = press right stick (build mode); Rotate = R1/RB; Change material L1/LB. — [Fortnite Wiki: Controls](https://fortnite.fandom.com/wiki/Controls)
- Wiki Combat Pro (Xbox, older and mixed with STW): ADS/heavy melee LT; Fire/melee RT; **Cycle weapon/harvest weapon Y ("hold to harvest")**; Reload X; Build Mode B, hold B to edit; Jump A; Sprint press LS; Map D-pad Up; Gadgets D-pad Left/Right. — [Fortnite Wiki: Controls](https://fortnite.fandom.com/wiki/Controls)
- Switch Builder Pro: ZL ADS/stairs, ZR attack/wall, L previous weapon/roof, R next weapon/floor, A toggle build/hold to edit, B jump, Y reload/interact (tap/hold), **X toggle harvesting tool**. — [Fortnite Wiki: Controls](https://fortnite.fandom.com/wiki/Controls)
- Keymap.io (Dec 2026): L3 sprint ("press stick to toggle auto-sprint"); jump Cross/A; crouch R3; fire R2; aim L2; reload/interact Square/X; next/previous weapon R1/L1; **harvesting tool Triangle/Y**; build mode Circle/B; Builder Pro build: wall R2, floor L1, stairs L2, roof R1 (conflicts with Dot Esports on floor/roof); edit = hold Circle/B; emote D-pad Down; inventory D-pad Up; ping D-pad Left; map touchpad/View. The page has duplicate R3 entries (look and crouch). — [Keymap.io](https://keymap.io/controls/fortnite/)
- Settings include "Controller Auto-Run" and "Edit Hold Time" (hold duration to enter edit mode). — [Fortnite Wiki: Settings](https://fortnite.fandom.com/wiki/Settings)

### Inferences
- The controller design splits the button into **tap vs. hold**: Square/X tap = reload, hold = interact. Circle/B tap = toggle build, hold = edit. Triangle/Y in Combat Pro tap = cycle, hold = harvest. This is how Fortnite fits ~20 verbs on a pad, and it's a good pattern for us (e.g. tap = light attack / hold = heavy on one button, or tap = sheathe / hold = swap weapon set).
- Melee on controller: the pickaxe has a dedicated face button (Triangle/Y), and "heavy melee" is listed on LT/ADS. This is consistent with the melee-weapon convention of Fire = combo and Aim = special.

### Gaps
- No verified Epic table of every button per preset for the current season. Old School and Quick Builder layouts could not be retrieved.
- Which preset is the factory default is unresolved (Old School vs. Builder Pro).

## (B3) Control-affecting settings defaults and Zero Build specifics

### Takeaway
Settings exist for **Toggle Sprint, Sprint By Default (auto-sprint), Sprint Cancels Reloading, Auto Open Doors, Hold To Swap Pickup, Toggle Targeting, Mark Danger When Targeting, Auto Pickup Weapons, Auto Sort Consumables, Reset Building Choice, Tap To Search/Interact, Controller Auto-Run, Edit Hold Time, Force Jog**. I found **no reliable source for their factory default values**. Sprint/mantle/stamina ("Tactical Sprint") arrived in **Ch3 S2 (v20.00, March 2022)**. Hurdle came in Ch4 S1 and was re-enabled in Ch5 S1 "now requires pressing Jump". Wall Kick/Roll Landing were added in Ch6 S1 and removed in Galactic Battle (v35.00). Zero Build reuses the build keys for "Pocket Items".

### Cited Findings
- Settings list (On/Off options, descriptions only, no defaults shown): Toggle Sprint ("on/off toggle or a hold to sprint"); **Sprint By Default** ("Sets sprint to be the default movement mode"); Sprint Cancels Reloading; Auto Open Doors; Hold To Swap Pickup; Toggle Targeting; Mark Danger When Targeting; Auto Pickup Weapons; Auto Sort Consumables To Right; Reset Building Choice; Tap To Search/Interact; Controller Auto-Run; Edit Hold Time. — [Fortnite Wiki: Settings](https://fortnite.fandom.com/wiki/Settings)
- Crouch on PC is a "toggle by default; hold available in settings". — [Keymap.io](https://keymap.io/controls/fortnite/) (low–medium confidence). OnlineGameCommands lists "Crouch (tap)/Slide (hold) Left Ctrl". — [OnlineGameCommands](https://www.onlinegamecommands.com/default-pc-fortnite-keyboard-keybinds/)
- Movement history: v19.00 (Ch3 S1) added Sliding. **v20.00 (Ch3 S2) added Mantling and Tactical Sprinting along with Stamina**, door bashing, and removed crouch-sprinting. v22.00 added Slide Kicking. v23.00 (Ch4 S1) introduced Hurdling (disabled and re-enabled several times). **v28.00 (Ch5 S1): Wall Climbing added; Hurdling re-enabled, "Now requires pressing Jump."** v33.00 (Ch6 S1) added Wall Kick, Wall Scramble, Ledge Jump and Roll Landing and removed Wall Climbing. v35.00 removed Wall Kick and Roll Landing. — [Fortnite Wiki: Movement](https://fortnite.fandom.com/wiki/Sprinting)
- Sprint puts the weapon away ("The player will put away their weapon and run much faster"). Slide = sprint plus hold crouch. Mantle is automatic when jumping at a ledge too high to jump onto. Hurdle is not stamina-limited. Roll Landing = tap jump right before landing. Speeds: Running 5.48 m/s, Crouch Running 4.18 m/s, Sprinting 6.47 m/s. Jumping drains stamina faster. — [Fortnite Wiki: Movement](https://fortnite.fandom.com/wiki/Sprinting)
- Zero Build (launched 29 Mar 2022): Pocket Items in an exclusive 6th slot are "activated by pressing the keybind typically reserved for Building". The pickaxe gives infinite stamina when equipped. Glider redeploy is enabled. — [Fortnite Wiki: Zero Build](https://fortnite.fandom.com/wiki/Zero_Build)
- Melee items that buff sprint (Typhoon Blade, Kneecapper, Reforged Infinity Blade) do so by raising sprint speed and/or reducing stamina drain. — [Fortnite Wiki: Movement](https://fortnite.fandom.com/wiki/Sprinting), [Typhoon Blade](https://fortnite.fandom.com/wiki/Typhoon_Blade)

### Inferences
- Since Ch3 S2, sprint is an explicit stamina-limited state that holsters the weapon. That makes "draw weapon" latency part of combat feel, and Epic tuned it (v22.20 added, and v22.40 removed, a delay in bringing out the weapon after sprint-slide). Equipping the pickaxe in ZB gives unlimited stamina, which effectively turns the melee tool into the "travel mode" item. This is a design pattern we could use, e.g. a sheathed or tool state that moves fastest.
- Mantle and hurdle are bound to Jump (contextual), not separate keys.

### Gaps
- Factory default values (On/Off) for Toggle Sprint, Sprint By Default, Sprint Cancels Reloading, Tap to Search, Toggle Targeting, Auto Open Doors, Hold to Swap Pickup, Reset Building Choice and Mark Danger: **not found in any accessible source**. From memory and unverified: Sprint By Default was historically Off on PC and Auto-Run/auto-sprint varied by platform. Check in-game.
- No dedicated "Tactical Sprint" binding separate from Sprint was found. The wiki treats Tactical Sprinting as the Sprint state.
