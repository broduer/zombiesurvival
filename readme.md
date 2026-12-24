# Zombie Survival

> **Browser Edition:** This repository now also contains an enhanced browser game (solo or local two-player co-op) built on the same gamemode ideas. Open [index.html](index.html) through any static web server (or use Run in FreeMilk) to play. No build step or dependencies are required.
>
> - **Survive six timed waves** with a three-person AI squad (Mara, Rook and Sledge), holding a hand-crafted map against a horde that paths around and tears through your barricades.
> - **Four maps** (Old House, Dead Mall, Asylum and Ravenholm), three difficulty modes, and persistent survivor progression with unlockable loadout items.
> - **Full arsenal** adapted from the gamemode: melee weapons, pistols, shotguns, SMGs, rifles and crossbows, plus deployable turrets, grenades and three trinket slots. Spend points earned from damage and kills at the Arsenal Crate.
> - **Zombie classes** unlock as waves advance (Fresh Dead, Classic, Headcrab, Ghoul, Fast, Bloated, Poison, Shadow Lurker, Lacerator) and bosses arrive on waves 3, 5 and 6: The Butcher, Nightmare and Bonemesh.
- **Workbench & salvage:** zombies occasionally drop weapon components (modular barrels, saw blades, energy cores, propane canisters). The Arsenal Crate's Workbench tab lets you combine an equipped base weapon with a component to assemble named modded variants with changed stats (nine recipes, including Sawhack Axe, Ion Glock 3, Gauss Impaler and Incinerator Sawed-Off). Crafted variants are tracked in your profile and listed in the shop. Unwanted equipped weapons can be dismantled into scrap, which automatically discounts shop purchases by up to half their point cost.
- **Endless Horde mode:** a third option on the deployment screen with no wave cap. Spawn pressure escalates every wave, bosses rotate back through The Butcher, Nightmare and Bonemesh after wave 6, and the squad gains a stacking survivor perk every three waves (Fury, Fortitude, Swift, Scavenger). Best waves survived and survival times are tracked per map and difficulty, and the Endless result screen shows the new records.
- **Playable Zombie Mode:** choose the horde side on the deployment screen. Each wave starts you as the default Classic Zombie, then you can switch to any class unlocked by the current wave (including boss classes The Butcher, Nightmare and Bonemesh, each with a cooldown signature ability: Cleave Slam, Shadow Blink and Bone Volley). Earn points from damaging and infecting AI survivors, spend them on evolution upgrades (Toughness, Ferocity, Swiftness, Focus, Virulence), and win by turning all three AI survivors before wave six ends. Controls: `C` class picker, `B` evolutions, `RMB`/`E` ability; touch: ABILITY / CLASS / EVOLVE buttons.
> - **Desktop controls:** WASD move, mouse aim, LMB attack, RMB shove, R reload, Q swap, Space dash, E board/repair/search, B Arsenal shop, F heal, G grenade, V deploy turret, Enter start wave early, Esc/P pause.
> - **Local two-player co-op:** toggle it on the deployment screen in Survivor or Endless on this screen and keyboard. Player 2 moves with the arrow keys, fires with Right Shift (auto-aim), boards/searches/opens the shop with `/`, reloads with `.`, swaps with `,` and dashes with Right Ctrl. Both players share the squad HUD, camera, wave timer and points, while each keeps their own health, weapons, ammo, trinkets, components and scrap; either can open the Arsenal shop at the crate and switch between P1/P2 in the shop header. On touch screens a second joystick cluster appears for P2.
> - **Gamepad support:** standard controllers — left stick move, right stick aim, RT fire, A interact, B dash, X swap, Y reload. Solo: first pad controls P1. Co-op: two pads map to P1 and P2; a single pad drives P2 while P1 uses mouse and keyboard.
> - **Touch controls:** twin virtual joysticks (left move, right aim + auto-fire) with action buttons, aim assist and portrait/landscape layouts.
> - Built with plain HTML, CSS and JavaScript modules in [`web/`](web), using Canvas 2D and procedural WebAudio — no external assets or libraries.
>
> To run locally: `python3 -m http.server 8080` from the repository root, then open `http://localhost:8080/`.

A gamemode for Garry's Mod where some players start as survivors and some as zombies.
The zombies try to kill all the survivors and turn them in to zombies.
That's the short version at least.

# Installation

1. Just put the zombiesurvival folder in garrysmod/gamemodes with all the other gamemode folders.
2. Zombie Survival should appear as a selectable gamemode on the main menu.

# Dedicated Servers

1. Refer to the Valve wiki on how to setup steamcmd and srcds [here](https://developer.valvesoftware.com/wiki/SteamCMD).
2. Get some maps. ZS_ maps are plentiful on the [Steam workshop](https://steamcommunity.com/workshop/browse/?appid=4000&searchtext=zs_) and the game also supports many other map types: CS_, DE_, ZM_, ZE_, ZH_, ZPS_, and more.
3. Either setup a custom voting script or use mapcycle_zombiesurvival.txt. Make a file called mapcycle_zombiesurvival.txt in base garrysmod folder. Put in names of maps without the .bsp ending. One per line.
4. `srcds.exe -port 27015 -console -game garrysmod -secure +ip 24.102.103.104 +hostport 27015 +gamemode zombiesurvival +maxplayers 32 +map zs_oldhouse +hostname "Your ZS Server"`
5. Run it. You now have a server. See other guides on the web for setting up sv_downloadurl. You may also wish to install your server as service or have an auto-start script.

# Contributors

* William "JetBoom" Moodhe <williammoodhe@gmail.com> - Creator and programmer
* 11k <tjd113@gmail.com> - Zombie view models
* Eisiger <k2deseve@gmail.com> - Zombie kill icons
* Typhon <lukas-tinel@hotmail.com> - HUD textures
* Austin "Little Nemo" Killey <austin_odyssey@yahoo.com> - Soundtrack
* Samuel <samuel_games@hotmail.com> - Board Kit model

# Additional Credits
* [Zombie Panic: Source](http://www.zombiepanic.org/) team for some melee weapon models.

# Legal
See the [LICENSE](https://github.com/JetBoom/zombiesurvival/blob/master/LICENSE) file.
