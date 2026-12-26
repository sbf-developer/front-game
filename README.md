# Front

A first-person team shooter that runs in the browser. Pick one of five nations and fight for the flags in modern towns on one big island.

![A soldier of Al-Sahra in Nordmark](docs/soldier.jpg)
![The bomb is planted](docs/bomb.jpg)
![Al-Sahra](docs/sahra.jpg)

**Play:** download the folder and open `index.html`. Nothing to install, and no internet needed.

This is an early draft. It has nothing to do with the code of Evermere apart from borrowed surfaces, sounds, trees and bodies.

## What is in it

- Five nations, each with its own rifle, machine gun, marksman rifle, close-range gun and rocket launcher.
- **Bomb**, five against five: attackers plant at A or B and guard it, defenders stop them or defuse it. One life per round, sides swap, first to six.
- Conquest (hold the flags), Team battle and Elimination.
- Three towns: Nordmark, Al-Sahra and Jade Coast.
- Blue bands are friends, red bands are enemies.
- Computer soldiers in squads who take cover, flank, throw grenades, crew tanks and shoot back.
- Tanks, jeeps and helicopters you can take over.
- Pick up the weapon of anyone who falls.

## Controls

| Key | Does |
|---|---|
| W A S D, mouse | Move, look |
| Left / right button | Shoot / aim (knife: heavy stab, grenade: short throw) |
| Shift | Walk without a sound (can be set to sprint) |
| W twice | Sprint |
| Ctrl or C, Space | Crouch or slide, jump or climb |
| 1 2 3 4 5, wheel, Q | Main weapon, pistol, knife, grenades, launcher; last weapon |
| E | Plant, defuse, pick up, get in or out |
| R, F, G | Reload, look the weapon over, drop it |
| B | Another role at the start of a round |
| T, Tab, Esc | Squad orders, scores, pause |

The picture lowers its sharpness by itself when the computer falls behind.

## Working on it

See `AGENTS.md`. After adding a script, run `python3 tools/index.py`. Sources and licences are in `assets/SOURCES.md`.
