// The places people fight over. Each one is built when it is first needed: W.raise(["nord", "port"]).
// Local metres: +x east, +z south, 0,0 the middle of the pad. Lanes run north to south; side 0
// starts in the south and side 1 in the north.
Object.assign(W, (() => {
  const { L, PI, min, max, abs, floor, hypot, hash, mix, sin, cos } = W, towns = {}, UP = .1;
  class Town {
    constructor(id, at) { this.id = id; this.name = at.name; this.x = at.at[0]; this.z = at.at[1]; this.y = at.y ?? W.height(this.x, this.z); this.size = at.size; this.flags = []; this.spawns = []; this.lookout = []; this.cover = []; this.trees = []; this.houses = []; this.up = false; this.turn = 0; }
    get b() { return (this.turn ? this._c : this._b) ?? (this[this.turn ? "_c" : "_b"] = new W.Build(this.x, this.z, this.turn, this.y + UP)); }
    // Lay the same streets twice, the second time turned half round, so neither side has the better ground.
    halves(f) { for (const q of [0, 1]) { this.turn = q * PI; f(q); } this.turn = 0; }
    at(x, z, yaw = 0, y = 0) { if (this.turn) { x = -x; z = -z; yaw += PI; } return new W.Build(this.x + x, this.z + z, yaw, this.y + UP + y); }
    house(x, z, w, d, o = {}) { const b = this.at(x, z, o.yaw || 0, o.y || 0); b.house({ w, d, ...o }); this.houses.push({ b, w, d, n: o.floors ?? 1, h: o.h ?? 3.1, ext: o.ext }); return b; }
    shell(x, z, w, d, o = {}) { const b = this.at(x, z, o.yaw || 0); b.block_({ w, d, ...o }); return b; }
    // A house that works anywhere: doors on every side, two rooms a floor, stairs in a corner.
    // e: side of the stairs (1 east, -1 west), o.top: the stairs go on to a flat roof.
    auto(x, z, w, d, floors, style, o = {}) {
      const r = hash(x * 3 + 7, z * 5 + 1), e = o.e ?? (r > .5 ? 1 : -1), hw = w / 2, hd = d / 2, p = e * w * (.02 + .08 * hash(x, z)), run = min(4.8, d - 4.4), end = -hd + 1.6 + run, open = d - run > 7.4, up = o.walls ?? true, doors = { s: [[-e * w * .24, o.wide ?? 1.5]], n: [[e * min(w * .2, hw - 4.6), 1.4]], [e > 0 ? "w" : "e"]: [[d * (.16 - .3 * hash(z, x)), o.wide ?? 1.4]], ...(open ? { [e > 0 ? "e" : "w"]: [[hd - 1.9, 1.4]] } : {}), ...o.doors };
      const b = this.house(x, z, w, d, { bay: 3.4, win: [1.2, 1.45, .9], floors, doors, walls: up && w > 10.5 ? Array.from({ length: floors }, (_, f) => { const x = p * (f % 2 ? -1 : 1), far = -e * (hw - .28), a = min(x, far), c = max(x, far); return [{ x, f, gaps: f ? [hd * .45, -hd * .55] : [-hd * .5, hd * .5] }, ...(d > 13 && o.cross !== false ? [{ z: f % 2 ? d * .06 : -d * .06, from: a, to: c, f, gaps: [mix(a, c, f % 2 ? .3 : .6)] }] : [])]; }).flat() : [], stairs: floors > 1 || o.top ? { x: e * (hw - 1.02), z: -hd + 1.6, dir: 0, side: -e, run } : undefined, ...o, doors, style }); if (o.top) { const y = .17 + floors * (o.h ?? 3.1), q = this.at(x, z, 0, y), m = -e * w * .12; q.block(m, 0, -hd * .1, r * .5, 2.2, 1.05, .4, style.slot === L.CONCRETE ? L.CONCRETE : L.STUCCO, style.roofCol ?? 0xaaa59a); q.crate(m - e * w * .14, 0, hd * .42, r * 2); q.crate(m - e * w * .14 + 1.05, 0, hd * .42 + .15, r * 3); if (style.ac) for (const k of [0, 1.1]) q.ac(m + k, 0, -hd * .5, PI); }
      if (o.top) this.look(b, -e * (hw - 1.2), .2 + floors * (o.h ?? 3.1), hd - 1.2, o.look ?? PI); return b;
    }
    // Row of arches (or posts) in front of a house, with a flat roof over the walk. x0,z0 to x1,z1 is the front line, outside on its +z hand; deep runs back.
    arcade(x0, z0, x1, z1, deep, h, s = {}) {
      const l = hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / l, uz = (z1 - z0) / l, n = max(1, Math.round(l / (s.bay ?? 3.4))), bx = uz * deep, bz = -ux * deep, g = l / n; if (s.posts) { for (let i = 0; i <= n; i++) this.b.box(x0 + ux * min(l - .1, max(.1, i * g)), 0, z0 + uz * min(l - .1, max(.1, i * g)), .2, h, .2, s.slot ?? L.TIMBER, s.col, { skip: "bt" }); }
      else this.b.wall(x0, z0, x1, z1, 0, h, { t: .4, slot: s.slot, col: s.col, inSlot: s.slot, inCol: s.col, inGlow: 0, bare: true, point: s.point, open: Array.from({ length: n }, (_, i) => ({ at: (i + .5) * g, w: g - .75, y: 0, h: min(h - .35, 2.95), kind: "hole", arch: s.arch ?? true })) });
      const cx = (x0 + x1) / 2 + bx / 2, cz = (z0 + z1) / 2 + bz / 2, yaw = Math.atan2(-uz, ux); if (s.shed) { const f = (a, k, v) => [x0 + ux * a + bx * k, v, z0 + uz * a + bz * k], P = [f(-.4, -.25, h - .05), f(l + .4, -.25, h - .05), f(l + .4, 1, h + .75), f(-.4, 1, h + .75)]; this.b.face(P, L.CORRUGATED, s.shed, { turn: false }); this.b.face(P.map(p => [p[0], p[1] - .06, p[2]]).reverse(), L.CORRUGATED, 0x8a8c88, { shade: .6 }); this.b.box((x0 + x1) / 2, h - .2, (z0 + z1) / 2, l, .16, .14, L.TIMBER, s.col, { yaw, solid: false }); this.b.solid(cx, h + .1, cz, l, .3, deep, L.CORRUGATED, { yaw }); }
      else { this.b.box(cx, h, cz, l + .1, .22, deep + .4, s.roof ?? L.CONCRETE, s.roofCol ?? 0xb0a48e, { yaw, face: { b: { slot: L.STUCCO, col: 0xe0d6c2, k: 1.5 } } }); }
    }
    // Garden or yard wall with a coping. gaps: [[at, width], ...] from the start.
    yard(x0, z0, x1, z1, h, slot, col, gaps = [], cap = 0x5a5f60, arch = false) { this.b.wall(x0, z0, x1, z1, 0, h, { t: .32, slot, col, inSlot: slot, inCol: col, inGlow: 0, inK: 1, bare: true, top: true, open: gaps.map(([at, w = 2, q = 9]) => ({ at, w, y: 0, h: arch ? min(h - .5, 2.7) : q, kind: "hole", arch })) }); const l = hypot(x1 - x0, z1 - z0), yaw = Math.atan2(z0 - z1, x1 - x0); if (cap) { let u = 0; const seg = (a, c) => c - a > .1 && this.b.box(mix(x0, x1, (a + c) / 2 / l), h, mix(z0, z1, (a + c) / 2 / l), c - a, .14, .56, L.TILE, cap, { yaw, solid: false }); if (!arch) for (const [at, w = 2] of [...gaps].sort((a, c) => a[0] - c[0])) { seg(u, at - w / 2); u = at + w / 2; } seg(u, l); } }
    // Wooden house on posts, stairs at both ends, room to walk beneath.
    stilt(x, z, w, d, col, o = {}) { const y = 2.5, b = this.at(x, z, o.yaw || 0, y); this.houses.push({ b, w, d, n: 1, h: 2.9 }); b.house({ w, d, floors: 1, h: 2.9, bay: 2.8, win: [1.1, 1.1, 1], gone: .4, t: .16, doors: { s: [[-w * .25, 1.4]], n: [[w * .25, 1.4]], e: [[0, 1.3]] }, roof: "shed", over: 1, fill: .6, style: { slot: L.PLANK, col, trim: 0xe9e2cc, frame: 0xe4dcc4, inCol: 0xc2b492, floorCol: 0x7a5f42, tile: o.tile ?? 0xa0a49e } });
      const g = this.at(x, z, o.yaw || 0); for (const a of [-w / 2 + .3, 0, w / 2 - .3]) for (const c of [-d / 2 + .3, d / 2 - .3]) g.box(a, 0, c, .24, y, .24, L.TIMBER, 0x5e4a35, { skip: "bt" }); for (const e of [-1, 1]) { const X = -e * w * .25, Z = e * (d / 2 + .75); g.box(X * .2, y, Z, w * .82, .15, 1.5, L.PLANK, 0x80664a, { shade: [.8, 1] }); const sx = X * .2 - e * (w * .41 + 3.6); g.stairs(sx, Z, e > 0 ? 1 : 3, 0, y + .15, { run: 3.6, w: 1.4, slot: L.PLANK, col: 0x80664a, rail: true, railCol: 0x5e4a35 }); g.rail(X * .2 - e * w * .4, Z + e * .7, X * .2 + e * w * .4, Z + e * .7, y + .15, { slot: L.TIMBER, col: 0x6b543c }); } return b; }
    // Ground cover, first in the list on top: [x0, z0, x1, z1, layer, colour, rise, shade]
    paint(list) {
      const b = this.b, cut = (R, [a, q, c, d]) => R.flatMap(r => { const [x0, z0, x1, z1] = r; if (a >= x1 || c <= x0 || q >= z1 || d <= z0) return [r]; return [[x0, z0, x1, max(z0, q)], [x0, min(z1, d), x1, z1], [x0, max(z0, q), max(x0, a), min(z1, d)], [min(x1, c), max(z0, q), x1, min(z1, d)]].filter(k => k[2] - k[0] > .01 && k[3] - k[1] > .01); });
      list.forEach((p, i) => { const [x0, z0, x1, z1, slot, col, y = 0, k = .96] = p; let R = [[x0, z0, x1, z1]]; for (let j = 0; j < i; j++) R = cut(R, list[j]); for (const [a, q, c, d] of R) { const nx = max(1, Math.ceil((c - a) / 40)), nz = max(1, Math.ceil((d - q) / 40)); for (let u = 0; u < nx; u++) for (let v = 0; v < nz; v++) { const A = mix(a, c, u / nx), C = mix(a, c, (u + 1) / nx), Q = mix(q, d, v / nz), D = mix(q, d, (v + 1) / nz); b.face([[A, y, D], [C, y, D], [C, y, Q], [A, y, Q]], slot, col, { shade: k }); }
          if (y) for (const [u, v, g, h] of [[a, d, c, d], [c, d, c, q], [c, q, a, q], [a, q, a, d]]) { b.face([[u, 0, v], [g, 0, h], [g, y, h], [u, y, v]], L.CONCRETE, 0xc2beb4, { shade: [.7, .7, 1, 1] }); } }
        b.solid((x0 + x1) / 2, y - 1, (z0 + z1) / 2, x1 - x0, 1, z1 - z0, slot); const e = [[x0, z1, x1, z1], [x1, z1, x1, z0], [x1, z0, x0, z0], [x0, z0, x0, z1]]; if (i === list.length - 1) for (const [a, q, c, d] of e) b.face([[a, y - (y ? y + .02 : .5), q], [c, y - (y ? y + .02 : .5), d], [c, y, d], [a, y, q]], y ? L.CONCRETE : slot, y ? 0xa8a49a : col, { shade: .8 }); });
    }
    // Where the town stops: a gravel shoulder and worn earth running out into the land in uneven tongues.
    verge(x0, z0, x1, z1, gravel, earth) {
      const b = this.b, E = [[x0, z1, x1, z1, 0, 1], [x1, z1, x1, z0, 1, 0], [x1, z0, x0, z0, 0, -1], [x0, z0, x0, z1, -1, 0]], land = (x, z) => W.height(this.x + x, this.z + z) - this.y - UP + .02;
      for (const [a, c, d, e, nx, nz] of E) { const l = hypot(d - a, e - c), n = Math.ceil(l / 2.6), at = (i, k) => { const u = i / n, x = mix(a, d, u), z = mix(c, e, u), end = min(i, n - i) < .5; const q = k === 0 ? 0 : k === 1 ? 1.6 + hash(i, l + nx) * .9 : 3 + hash(i, l + nz + 5) * 4, tx = (d - a) / l * (i === 0 ? -1 : i === n ? 1 : 0) * q, tz = (e - c) / l * (i === 0 ? -1 : i === n ? 1 : 0) * q, X = x + nx * q + tx, Z = z + nz * q + tz; return [X, k === 0 ? -.005 : land(X, Z) + (k === 1 ? .035 : 0), Z]; };
        for (let i = 0; i < n; i++) for (const k of [0, 1]) b.face([at(i, k + 1), at(i + 1, k + 1), at(i + 1, k), at(i, k)], k ? L.DIRT : L.LITTER, k ? earth : gravel, { shade: k ? [.95, .95, .9, .9] : .92 }); }
    }
    // White bars to cross a street on. along: 0 the street runs north-south.
    zebra(x, z, w, along = 0) { for (let i = -w / 2 + .3; i < w / 2; i += .95) { const p = along ? [[x - 1.3, .013, z + i + .45], [x + 1.3, .013, z + i + .45], [x + 1.3, .013, z + i], [x - 1.3, .013, z + i]] : [[x + i, .013, z + 1.3], [x + i + .45, .013, z + 1.3], [x + i + .45, .013, z - 1.3], [x + i, .013, z - 1.3]]; this.b.face(p, L.PAINT, 0xd8d4c4, { d: 1 }); } }
    drain(x, z) { this.b.box(x, .002, z, .7, .012, .7, L.METAL, 0x4a4c4c, { d: 1, solid: false, skip: "b", metal: .3 }); }
    stripes(x, z0, z1, along = 0) { for (let z = z0; z < z1; z += 5) { const q = along ? [[z, .012, x + .08], [z + 2.2, .012, x + .08], [z + 2.2, .012, x - .08], [z, .012, x - .08]] : [[x - .08, .012, z + 2.2], [x + .08, .012, z + 2.2], [x + .08, .012, z], [x - .08, .012, z]]; this.b.face(q, L.PAINT, 0xd8d4c4, { d: 1 }); } }
    flag(name, x, z, y = 0) { this.flags.push({ id: "ABC"[this.flags.length], name, x: this.x + x, y: this.y + UP + y, z: this.z + z, r: 9 }); }
    spawn(side, list) { for (const [x, z, yaw = side ? PI : 0] of list) this.spawns.push({ x: this.x + x, y: this.y + UP + .15, z: this.z + z, yaw, side }); }
    row(side, z, x0, x1, n) { this.spawn(side, Array.from({ length: n }, (_, i) => [mix(x0, x1, (i + .5) / n), z + (i % 2) * (side ? 3 : -3)])); }
    look(b, x, y, z, yaw) { this.lookout.push({ x: b.wx(x, z), y: b.y + y, z: b.wz(x, z), yaw: yaw + b.yaw }); }
    lift(x, z) { if (this.turn) { x = -x; z = -z; } return max(0, min(.3, W.solid.floorAt(this.x + x, this.z + z, this.y + UP + .3, .05) - this.y - UP)); }
    // Many small things: "kind x z yaw(degrees) ...rest"
    set(text) { for (const l of text.trim().split(/\s*[\n;]\s*/)) { const [k, x, z, a = 0, ...r] = l.split(/\s+/); this.b[k](+x, this.lift(+x, +z), +z, a * PI / 180, ...r.map(v => /^[-0-9.x]/.test(v) ? Number(v) : v)); } }
    grove(list) { const k = this.turn ? -1 : 1; for (let [x, z, s = 1] of list) { x *= k; z *= k; this.trees.push({ x: this.x + x, z: this.z + z, y: this.y + UP, s }); } }
    raise() { if (this.up) return this; this.up = true; const a = performance.now(); plans[this.id](this); if (W.flora?.plant) { const k = { nord: ["oak", "oak"], jade: ["cherry", "oak"], sahra: ["palm", "palm"], savan: ["acacia", "oak"], selva: ["palm", "fig"] }[this.id]; if (k) this.trees.forEach((q, i) => W.flora.plant(k[i % 3 === 2 ? 1 : 0], q.x, q.z, q.s * .72, q.y + this.lift(q.x - this.x, q.z - this.z))); W.flora.refresh(); } W.batch.finish(); for (const f of this.flags) f.town = this.id; this.ms = performance.now() - a; W.emit("raised", this); return this; }
  }
  const plans = {}, place = (id, f) => plans[id] = f;
  const raise = ids => [].concat(ids).map(k => towns[k].raise());
  W.prepare("Drawing up the towns", () => { for (const [k, v] of [...Object.entries(W.nations), ...Object.entries(W.sites)]) if (plans[k]) { const t = towns[k] = new Town(k, v); t.y = W.height(t.x, t.z); } });
  return { towns, raise, place };
})());
