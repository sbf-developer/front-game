# How the soldiers are built

`gear.py` tailors uniform, boots, gloves, vests, kits, headgear, side bands and the bomb bag on a MakeHuman body; `heads.py` makes the ten heads and masks; `run.py` runs both; `packit.py` cuts the three levels of detail, shades them and writes `assets/troops.js`.

They lean on the body, skeleton and tailoring modules of the older game's people pipeline (`body.py`, `mh.py`, `skel.py`, `tailor.py`, `wardrobe.py`, `mocap.py`, `clips.pkl`) with the MakeHuman CC0 data and Blender's `bpy`. Put them all in one folder, then:

    python3 run.py heads            # once, or after changing heads.py
    python3 run.py body             # after changing gear.py
    python3 packit.py ../assets/troops.js

`strips.js` films single soldiers, twelve frames side by side: walking, strafing, turning, reloading, being hit, dying. `S=walk,die_head node ws.cjs . tools/troops/strips.js /tmp/s_`.
