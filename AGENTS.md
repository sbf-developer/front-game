# Working on Front

An offline first-person shooter in Three.js r160. Five nations on one island fight for ground. It opens by double-clicking `index.html`: no server, no build step, no network. It must run smoothly on a small laptop chip (Intel UHD 620, 1280x720) and still look and feel good. Evermere, the older game, is a separate project: take assets from it, never change it.

## Budgets for one picture (hard limits, with everybody in view)

| What | Triangles | Draws |
| --- | --- | --- |
| Land, sky, sea | 60k | 50 |
| City | 90k | 45 |
| Plants | 60k | 20 |
| Soldiers (48 alive) and what they carry | 70k | 12 |
| Vehicles | 30k | 16 |
| Own hands and weapon | 20k | 6 |

All logic together under 5 ms per frame on this workspace. One directional light, one hemisphere light, one shadow map; no point lights, no post-processing. Flashes are additive sprites plus a glow value.

## Rules

- Classic scripts, order fixed in `index.html`; everything hangs on `W` (`js/core.js`). One file adds one or a few names to `W`. No other globals.
- `W.prepare(label, fn)` for loading work, `W.frame(order, name, fn(dt, t))` for per-frame work: 10 input/player, 20 brains, 30 vehicles, 40 bullets, 60 land/plants, 80 bodies, 90 light, 100 draw. `W.on/emit` for events.
- No allocation in hot loops. Reuse vectors.
- Models are built with `W.Kit` (`js/kit.js`) and drawn by `W.solidMat` (vertex colours + a layer of the shared sheet). `glassMat` for panes. New shaders only when nothing else can do it. Bevels (44 triangles) only on things seen from arm's length.
- `W.height(x,z)` is the land. `W.solid` is everything solid: `add`, `move`, `remove`, `ray`, `clear`, `walk`, `floorAt`. Anything a person could hide behind has a solid that matches its look, with `mat` = its layer.
- Directions: y up, metres, yaw 0 looks along -z, yaw grows to the left (as `cam.rotation.y`).
- Casting: soldiers and people belong to their homeland: Nordmark European, Jade Coast East Asian, Al-Sahra Arab, Savanna Union African, Rio Verde South American. All five are equally modern, capable and dignified; no caricature. Nations, badges and flags are invented: no real countries, flags, religious signs or unit names.
- Sound: dry, close, recorded where possible. Nothing jingly, no echo effects.

## Who provides what

- `js/build.js`, `js/cities.js`: `W.batch` (static pieces merged by 64 m chunk and three detail levels), `W.Build` helper, and `W.towns[id] = { id, name, x, y, z, flags:[{x,y,z,name}], spawns:[{x,z,yaw}], cover:[...] , lookout:[{x,y,z,yaw}] }` for the five nations and four sites.
- `js/troops.js`, `assets/troops.js`: `W.troops`.
  - `make({nation, kit, seed}) -> u` ; `kit` is `rifle | support | sniper | rocket | medic`. `free(u)`.
  - Written by others each frame: `u.x,y,z,yaw,pitch,vx,vz` (world speed), `u.stance` 0 stand 1 crouch 2 prone, `u.gun` id or null, `u.aiming`, `u.act` (`null|"reload"|"throw"|"melee"|"mount"|"seat"|"revive"`), `u.actAt` start time, `u.fired` time of last shot, `u.hitAt,u.hitX,u.hitZ` flinch, `u.dead` null or `{at, x, y, z, part}` (impulse direction), `u.show`.
  - Provides: `u.eye(out)`, `u.muzzle(out, dirOut)`, `hit(u, ox,oy,oz, dx,dy,dz, far) -> null | {t, part}` with part `head|chest|belly|arm|leg`, and draws all soldiers at frame order 80, thrift by distance.
- `js/guns.js`: `W.guns[id] = {name, nation, kind, damage, rpm, mag, reserve, reload, reloadEmpty, spread, kick, zoom, speed, range, pellets, modes, model(lod) -> Kit, grip...}`, `js/hands.js`: `W.hands`: the view model (`equip(id)`, `fire()`, `reload(empty)`, `throw()`, `melee()`, reads `W.me`), overlay scene.
- `js/vehicles.js`, `js/ships.js`: `W.vehicles.list`, `spawn(kind, nation, x, z, yaw)`, `nearest(x,y,z)`, `enter(v, who, seat)`, `leave(who)`, `v.control = {gas, steer, brake, up, aimYaw, aimPitch, fire, alt}` so a player or a brain can drive, `v.hurt(amount, kind, by, x,y,z)`, `v.crew[]`.
- `js/fight.js`: `W.shoot(by, gunId, ox,oy,oz, dx,dy,dz)`, `W.rocket(...)`, `W.grenade(...)`, `W.blast(x,y,z, radius, damage, by, kind)`, `W.fx` (tracer, puff, spark, flash, smoke, scar, debris). `js/sound.js`: `W.sound.play(name, {at, gain, rate})`, `W.sound.shot(gunId, x,y,z)`.
- `js/war.js`, `js/brain.js`, `js/player.js`, `js/hud.js`, `js/menu.js`: the match, the soldiers' minds, `W.me`, the screen.
- A unit (player or soldier) is `{id, team, nation, name, hp, x,y,z, yaw,pitch, body, gun, ...}` in `W.units`. `W.hurt(u, amount, {by, gun, part, dx,dy,dz})`.

## Testing

`node /home/claude/work/ws.cjs <folder> <scenario.js> <outprefix> [w h]` through `/home/claude/work/one.sh <seconds> ...` (two shared browser slots). A scenario gets `(p, save, out)`; the page has `go(n, ms)`, `quiet(n, ms)` (no drawing) and `save(name)` writes a picture. Look at your pictures and fix what looks wrong before calling anything done.

## What the game is now

- Three towns are offered in the menu: nord, sahra, jade. The other places exist in code but are not offered or polished.
- Feel comes first: movement, recoil, hits, sound. Judge motion from strips of frames, never one still.
- `js/bomb.js` holds the bomb mode and the over-the-shoulder view for those who are out. `W.war.single()` is true for modes with one life per round.
- Controls follow CS:GO: 1 main, 2 pistol, 3 knife, 4 grenades, E use, G drop, F inspect, Q last, Shift quiet walk (a setting makes it sprint), Ctrl or C crouch.
- Blue is friend, red is enemy, everywhere: arm bands, markers, map, names.
- Sounds: own guns go through the `gun` bus with a soft clip, hits and reloads through `ui`. No jingles, no echo.
- three r160 warns on `updateRange`; use `clearUpdateRanges` and `addUpdateRange`, a warning per frame costs real time.
