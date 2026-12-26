# Front

A first-person team shooter that runs in the browser. Pick one of five nations and fight for the flags in modern towns on one big island.

![A soldier of Al-Sahra in Nordmark](docs/soldier.jpg)
![Driving through town](docs/jeep.jpg)

**Play:** download the folder and open `index.html`. Nothing to install, and no internet needed.

This is an early draft. It has nothing to do with the code of Evermere apart from borrowed surfaces, sounds, trees and bodies.

## What is in it

- Five nations, each with its own rifle, machine gun, marksman rifle, close-range gun and rocket launcher.
- Three games: Conquest (hold the flags), Team battle and Elimination (rounds, no coming back until the next one).
- Computer soldiers in squads who take cover, flank, throw grenades, crew tanks and shoot back.
- Tanks, jeeps and helicopters you can take over.
- Pick up the weapon of anyone who falls.

## Controls

| Key | Does |
|---|---|
| W A S D, mouse | Move, look |
| Left / right button | Shoot / aim |
| Shift, Space, C, Z | Sprint, jump or climb, crouch or slide, lie down |
| R, 1 2 3, Q | Reload, change weapon |
| G, H, V | Grenade, smoke, knife |
| F | Take a weapon, get in or out |
| T | Squad: follow me, or take the nearest flag |
| Tab, Esc | Scores, pause |

The picture lowers its sharpness by itself when the computer falls behind.

## Working on it

See `AGENTS.md`. After adding a script, run `python3 tools/index.py`. Sources and licences are in `assets/SOURCES.md`.
