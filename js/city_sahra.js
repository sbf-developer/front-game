// Al-Sahra: flat-roofed courts of mud brick and plaster round a covered souk, new offices to the east.
W.place("sahra", t => {
  const { L, PI } = W, b = t.b, A = L.ASPHALT, S = L.PAVER, D = L.DIRT;
  t.paint([[-15, -14, 15, 14, S, 0xc9b48c], [-66, -112, -56, 112, A, 0x807a6e], [54, -112, 66, 112, A, 0x807a6e], [-5, -112, 5, 112, S, 0xbfa87e], [-112, -60, 112, -50, A, 0x807a6e], [-112, 46, 112, 55, S, 0xb8a47e], [-56, -4, 54, 4, D, 0xc2a676], [-112, -112, 112, -96, A, 0x837d70], [-112, 96, 112, 112, D, 0xbd9f70], [-112, -112, 112, 112, L.SAND, 0xd0b484]]);
  t.stripes(60, -108, 108); t.stripes(-61, -108, 108);
  const mud = (c = 0xc49a68, x) => ({ slot: L.MUDBRICK, col: c, trim: 0xb58d5c, frame: 0x5c4630, floor: L.STUCCO, floorCol: 0xb9a07a, inCol: 0xe4d6b8, roof: L.STUCCO, roofCol: 0xc7a878, stair: L.STUCCO, stairCol: 0xbfa27a, arch: true, archWin: true, cap: false, ...x }), pl = (c = 0xe2cfa8, x) => ({ ...mud(c), slot: L.STUCCO, trim: 0xcdb48a, frame: 0x3f6a70, ...x }), O = { top: true, win: [.95, 1.5, .95], bay: 3.8, h: 3.2 };
  // Souk: arcades facing each other under stretched cloth
  t.auto(-26, -28, 22, 24, 2, pl(), { ...O, e: -1, use: "shop", look: -PI / 2 }); t.auto(25, -28, 21, 24, 1, mud(), { ...O, e: 1, use: "shop", look: PI / 2 });
  t.auto(-25, 25, 21, 20, 1, mud(0xb98e60), { ...O, e: -1, use: "shop", look: -PI / 2 }); t.auto(26, 25, 22, 20, 2, pl(0xdcc094), { ...O, e: 1, use: "shop", look: PI / 2 });
  const ar = { slot: L.STUCCO, col: 0xe0cba2, roof: L.STUCCO, roofCol: 0xc7a878, bay: 3.6 };
  t.arcade(-9, -16.5, -9, -40, 5.6, 3.5, ar); t.arcade(9, -40, 9, -16.5, 5.2, 3.5, ar); t.arcade(-9, 35, -9, 15.5, 5.2, 3.5, ar); t.arcade(9, 15.5, 9, 35, 5.6, 3.5, ar);
  let i = 0; for (const z of [-38, -32, -26, -20, 18, 24, 30]) { const c = [0xb8503a, 0xe6d3a4, 0x3f7a80, 0xd09a3c][i++ % 4], q = (u, v) => [W.mix(-8.6, 8.6, u), 3.75 - .8 * Math.sin(u * PI), z - 2.3 + v * 4.4]; for (let k = 0; k < 6; k++) b.face([q(k / 6, 1), q((k + 1) / 6, 1), q((k + 1) / 6, 0), q(k / 6, 0)], L.SAIL, c, { shade: .95, glow: .05 }); }
  // Second ring of courts
  t.auto(-46, -30, 14, 20, 2, mud(0xbd9163), { ...O, e: 1 }); t.auto(45, -30, 13, 20, 2, pl(0xe6d5b2), { ...O, e: -1 }); t.auto(-46, 24, 14, 22, 2, pl(0xd9b98a), { ...O, e: 1 }); t.auto(46, 24, 13, 21, 1, mud(), { ...O, e: -1 });
  t.yard(-36, -15.2, -39.5, -15.2, 2.6, L.MUDBRICK, 0xc09765, [], 0); t.yard(-53, -8, -18, -8, 2.4, L.MUDBRICK, 0xc09765, [[6, 3], [20, 2.4, 9], [31, 3]], 0, true); t.yard(18, 8, 52, 8, 2.4, L.MUDBRICK, 0xc09765, [[4, 3], [16, 2.4], [28, 3]], 0, true);
  // North: houses with roofs you can cross; south: the caravan yard
  t.auto(-38, -78, 26, 22, 2, pl(0xe4d2ac), { ...O, look: PI }); t.auto(-13, -79, 14, 20, 1, mud(), { ...O, e: -1 }); t.auto(13, -79, 14, 20, 2, pl(0xd6b98c), { ...O, e: 1 }); t.auto(37, -78, 24, 22, 1, mud(0xb98e60), { ...O, h: 3.6, use: "store" });
  t.auto(-37, 76, 24, 24, 2, mud(0xc09565), { ...O, look: 0 }); t.auto(-12, 77, 13, 20, 1, pl(), { ...O, e: -1 }); t.auto(12, 77, 13, 20, 1, mud(), { ...O, e: 1 }); t.auto(38, 76, 25, 24, 2, pl(0xe0cca4), { ...O, use: "store" });
  // East: the new quarter in glass and pale concrete
  t.shell(84, -80, 24, 28, { floors: 7, h: 3.4, curtain: true, bay: 2.4, style: { slot: L.CONCRETE, col: 0xd9d0bd, glass: 0x28505a } }); t.auto(83, -28, 23, 28, 3, { slot: L.CONCRETE, col: 0xe0d8c6, trim: 0xb7ad98, frame: 0x2f3a3c, floor: L.CONCRETE, floorCol: 0xb5ad9c, roofCol: 0xa79e8b, ac: true }, { top: true, h: 3.4, bay: 2.8, win: [2.3, 2.4, .4], use: "office", look: PI / 2 }); t.shell(84, 22, 22, 28, { floors: 5, h: 3.4, curtain: true, bay: 2.6, style: { slot: L.CONCRETE, col: 0xe3dac8, glass: 0x34565c } }); t.shell(84, 78, 24, 26, { floors: 4, h: 3.2, bay: 3, win: [1, 1.7, .8], style: { slot: L.STUCCO, col: 0xe2cfa8, trim: 0xf0e4c8, shutters: 0x3f6a70 } });
  // West: old town wall of houses
  for (const [z, d, n, c, m] of [[-82, 24, 3, 0xc49a68, 1], [-32, 24, 3, 0xdcc49a, 0], [26, 20, 2, 0xbd9163, 1], [78, 26, 3, 0xe0cca4, 0]]) t.shell(-83, z, 22, d, { floors: n, h: 3.3, bay: 3.6, win: [.8, 1.4, 1], style: { slot: m ? L.MUDBRICK : L.STUCCO, col: c, trim: 0xb58d5c, roofCol: 0xc7a878, glass: 0x2a2a26 } });
  t.auto(-83, -4, 20, 16, 2, mud(0xcaa272), { ...O, look: -PI / 2 });
  // Wind tower over the square
  const wt = t.at(-19, -10.5); wt.box(0, 0, 0, 3.4, 8.6, 3.4, L.MUDBRICK, 0xc39a69, { skip: "b" }); for (const e of [-1, 1]) for (const f of [-1, 1]) wt.box(e * 1.45, 8.6, f * 1.45, .5, 2.6, .5, L.MUDBRICK, 0xc39a69, { solid: false }); wt.box(0, 8.6, 0, .4, 2.6, 2.6, L.MUDBRICK, 0xa98253, { solid: false }); wt.box(0, 11.2, 0, 3.7, .35, 3.7, L.MUDBRICK, 0xc39a69, { solid: false });
  const M = new W.Kit(); M.lathe([[2.4, 0], [2.4, .8], [2.4, .8], [2, .8], [2, .8], [2, .4]], L.TILE, 0x3f8a92, { n: 8 }).lathe([[2, .6], [0, .6]], L.GLASS, 0x35707a, { n: 8 }).lathe([[.4, .4], [.3, 1.4], [.9, 1.6], [0, 1.6]], L.STUCCO, 0xe6d6b4, { n: 8 }); b.put(M, 0, 0, 0, PI / 8, 0); b.solid(0, 0, 0, 4.4, .8, 2, L.STONEWALL); b.solid(0, 0, 0, 2, .8, 4.4, L.STONEWALL); b.solid(0, 0, 0, 3.4, .8, 3.4, L.STONEWALL);
  t.set(`stall -6.8 -30 90 0xb8503a; stall 6.8 -24 -90 0x3f7a80; stall -6.8 22 90 0xd09a3c; stall 6.8 29 -90 0xb8503a; crate -3 -34; crate 3 -19; barrel 2 20 0 0x9a6a34; barrel -2.4 -21 0 0x9a6a34; sandbags 0 -44; sandbags 0 40; crate -2 31; crate 2.8 -30 30
    sandbags -9 7 30; sandbags 9 -7 30; crate -11 -5; crate -11.4 -6.1 20; barrel 11 8 0 0x9a6a34; stall 11 -11 200 0xd09a3c; stall -11 11 20 0x3f7a80; planter 0 -11 0 2.2 0xc4a474; planter 0 11 0 2.2 0xc4a474
    sandbags -2 -66 0; sandbags 2 62 0; crate 3 -88; crate -3 88; jersey -3 -98; jersey 3 98; crate -3.5 -72; barrel 3.6 70 0 0x9a6a34
    car -58.5 -38 0 0xd8cfb8 2; car -64 -66 180 0x6a7a80; car -58.5 14 0 0xc8b890 1; car -64 40 180 0x8a3a2c 2; car -58.5 80 0 0xb4b4ac; sandbags -61 -12; sandbags -61 60; jersey -61 -86 12; jersey -61 -26 -80; jersey -61 28 10; crate -57.6 -2; crate -57.4 -.8 25; barrel -64.6 4; crate -64.5 -46
    car 57 36 180 0xe4dcc8; car 63.5 66 0 0x3a5a6a 1; car 57 -14 180 0x20262a; car 63.5 -40 0 0xb8a478 2; car 57 -78 180 0x7a2f28; sandbags 60 12; sandbags 60 -58; jersey 60 84 10; jersey 60 -92 -10; jersey 60 -22 80; crate 55.5 4; crate 55.8 5.2 30; barrel 64.4 -16; crate 64 24; planter 68 -48 0 2.2 0xc4a474; planter 68 -8 0 2.2 0xc4a474
    sandbags -28 -55 90; jersey 24 -55 80; car -42 -52.5 90 0xc8c0a8 2; car 40 -57.5 -90 0x8a8a80; crate -14 -52; crate 14 50; sandbags 28 50 90; stall -34 48 180 0xb8503a; stall -20 53 0 0x3f7a80; barrel -44 51; crate 44 49; crate -30 -1 10; sandbags -40 1 80; sandbags 38 -1 80; barrel 28 2 0 0x9a6a34; crate 22 -2
    crate -36 -40; crate 36 -42; crate -36 38; crate 37 37; barrel -35.5 -39; barrel 36 38.4 0 0x9a6a34; rubble -70 48; rubble 70 50 0 1.6 0xcabb9c
    jersey -101 -50 90; car -103 -10 0 0xc0b08a 2; sandbags -99 40 90; crate -98 58; barrel -99 -24; jersey 103 -48 90; car 104 4 180 0xe0d8c4; sandbags 101 44 90; crate 100 54; jersey 101 96 95
    sandbags -32 -99; sandbags 32 -99; sandbags -32 98; sandbags 32 98; jersey -78 -101; jersey 78 101; rubble -78 100 0 1.6 0xc4a474; jersey 78 -101; crate -50 99; crate 50 -99`);
  b.tank(-9, 7, -80, 0, 0x5b8a92); b.tank(40, 3.6, 78 - 78 + 26, 0, 0x5b8a92, .5); i = 0; for (const [x, z, a] of [[71.3, -30, -90], [71.6, 18, -90], [-71.6, 0, 90], [35, 63.7, 180], [-39, -66.7, 0]]) b.sign(x, 3.5, z, a * PI / 180, 4.4, .75, [0x2c6068, 0x8a3a2a, 0xe4d2a4][i % 3], i % 3 === 2 ? 0x5a3a20 : 0xf6ecd2, 21 + i++);
  for (const [x, z] of [[53, -44], [53, 18], [53, 60], [67, -10], [67, 44], [-55, -46], [-55, 44], [-67, 14]]) b.lamp(x, 0, z, x > 60 || x < -60 && x > -60 ? -PI / 2 : x < 0 ? -PI / 2 : PI / 2, 0x4a4a44);
  t.grove([[-12, -11], [12, 11], [-12, 12], [12, -12], [52, -60], [52, 40], [68, -52], [68, 4], [68, 40], [-52, -44], [-52, 40], [-98, 98], [98, 98], [-70, 98], [20, 99], [-20, 99]]);
  t.flag("Potters' Court", -39.5, 6); t.flag("Covered Souk", 0, -5.5); t.flag("Glass Quarter", 60, -34);
  t.row(0, 105, -92, 92, 16); t.row(1, -105, -92, 92, 16);
});
