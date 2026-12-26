"""Writes the script order into index.html from what exists."""
import os,glob,re
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
order=['three.min.js','assets/sheet.js','assets/sounds.js','js/core.js','js/kit.js','js/gfx.js','js/solid.js','js/land.js','assets/trees.js','js/flora.js','js/build.js','js/house.js','js/cities.js','js/city_*.js','js/guns.js','assets/troops.js','js/troops.js','assets/hands.js','js/hands.js','js/hulls.js','js/vehicles.js','js/ships.js','js/sound.js','js/fight.js','js/nav.js','js/player.js','js/brain.js','js/bomb.js','js/war.js','js/hud.js','js/menu.js','js/start.js']
l=[]
for p in order: l+=sorted(glob.glob(p))
l=list(dict.fromkeys(l)); known=set(l); extra=[p for p in glob.glob('js/*.js')+glob.glob('assets/*.js') if p not in known]
if extra: print('not listed:',extra)
open('index.html','w').write('<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Front</title>\n<meta name="claude:search" content="A first-person team shooter in the browser. The player picks one of five nations and fights computer soldiers over flags in modern towns on an island, with rifles, rockets, tanks, jeeps and helicopters.">\n<link rel="stylesheet" href="style.css"></head>\n<body><canvas id="view"></canvas><div id="hud"></div><div id="menu"></div>\n'+'\n'.join(f'<script src="{p}"></script>' for p in l)+'\n</body></html>\n')
