// Buildings. W.batch gathers static pieces by square and three levels of detail, W.Build
// lays walls, floors, stairs and props in a turned frame and gives each the solid it looks like.
Object.assign(W, (() => {
  const { floor, min, max, abs, hypot, sin, cos, PI, L, span, V, hash, mix } = W, SIZES = [64, 48, 24, 64];
  const TAGS = "lrbtkf", hexes = new Map(), tone = new T.Color();
  const bytes = c => { let b = hexes.get(c); if (!b) { tone.set(c); hexes.set(c, b = [tone.r, tone.g, tone.b].map(v => Math.round(Math.sqrt(v) * 255))); } return b; };
  // Growable packed arrays, the same 32 byte vertex the kit makes.
  class Bin {
    constructor() { this.n = 0; this.m = 0; this.cap = 0; this.grow(512); this.ix = new Uint32Array(1536); }
    grow(c) { const old = this.p && [this.p, this.nr, this.c, this.a, this.u]; this.cap = c; this.p = new Float32Array(c * 3); this.nr = new Int8Array(c * 4); this.c = new Uint8Array(c * 4); this.a = new Uint8Array(c * 4); this.u = new Float32Array(c * 2); if (old) [this.p, this.nr, this.c, this.a, this.u].forEach((a, i) => a.set(old[i])); }
    room(n, m) { if (this.n + n > this.cap) this.grow(max(this.cap * 2, this.n + n)); if (this.m + m > this.ix.length) { const o = this.ix; this.ix = new Uint32Array(max(o.length * 2, this.m + m)); this.ix.set(o); } }
    vert(x, y, z, nx, ny, nz, b, shade, slot, metal, glow, u, v) { const i = this.n++, j = i * 3, k = i * 4; this.p[j] = x; this.p[j + 1] = y; this.p[j + 2] = z; this.nr[k] = nx * 127; this.nr[k + 1] = ny * 127; this.nr[k + 2] = nz * 127; this.c[k] = b[0]; this.c[k + 1] = b[1]; this.c[k + 2] = b[2]; this.c[k + 3] = shade * 255; this.a[k] = slot; this.a[k + 1] = metal * 255; this.a[k + 2] = glow * 255; this.u[i * 2] = u / span[slot]; this.u[i * 2 + 1] = v / span[slot]; }
    quad() { const q = this.n - 4, i = this.ix; let m = this.m; i[m++] = q; i[m++] = q + 1; i[m++] = q + 2; i[m++] = q; i[m++] = q + 2; i[m++] = q + 3; this.m = m; }
    geometry() { const g = new T.BufferGeometry(), n = this.n, at = (k, a, s, u) => g.setAttribute(k, new T.BufferAttribute(a.slice(0, n * s), s, u)); at("position", this.p, 3); at("normal", this.nr, 4, true); at("dye", this.c, 4, true); at("aux", this.a, 4); at("uv", this.u, 2); g.setIndex(new T.BufferAttribute(n > 65535 ? this.ix.slice(0, this.m) : Uint16Array.from(this.ix.subarray(0, this.m)), 1)); g.computeBoundingSphere(); return g; }
  }
  const chunks = new Map(), group = new T.Group(); W.scene.add(group); group.matrixAutoUpdate = false;
  const batch = {
    chunks, group,
    bin(x, z, d) { const S = SIZES[d], a = floor(x / S), b = floor(z / S), k = S + "," + a + "," + b; let c = chunks.get(k); if (!c) chunks.set(k, c = { a, b, S, bins: [], mesh: [], draws: 0 }); return c.bins[d] ??= new Bin(); },
    // Turn everything gathered so far into meshes. d: 0 always, 1 middle, 2 near, 3 glass.
    finish() { for (const c of chunks.values()) c.bins.forEach((b, d) => { if (!b.n || c.mesh[d]) return; const m = new T.Mesh(b.geometry(), d === 3 ? W.glassMat : W.solidMat); m.castShadow = d < 1; m.receiveShadow = d < 3; m.matrixAutoUpdate = false; m.renderOrder = d === 3 ? 4 : 0; m.userData.bin = b; b.mesh = m; b.p = b.nr = b.c = b.a = b.u = b.ix = null; c.mesh[d] = m; group.add(m); }); look(true); }
  };
  let next = 0; function look(now) { if (!now && --next > 0) return; next = 6; const p = W.cam.position, q = W.pace.detail; for (const c of chunks.values()) { const S = c.S, d = hypot(max(0, abs(p.x - (c.a + .5) * S) - S / 2), max(0, abs(p.z - (c.b + .5) * S) - S / 2)), h = abs(p.y - 20) * .5, r = d + max(0, h - 20); const m = c.mesh; if (m[0]) m[0].visible = r < 620; if (m[1]) m[1].visible = r < 25 * q; if (m[2]) m[2].visible = r < 15 * q; if (m[3]) m[3].visible = r < 70 * q; } }
  W.frame(61, "city", () => look());

  const OUT = { shade: 1 };
  class Build {
    constructor(x, z, yaw = 0, y = W.height(x, z)) { this.x = x; this.y = y; this.z = z; this.yaw = yaw; this.c = cos(yaw); this.s = sin(yaw); }
    wx(x, z) { return this.x + x * this.c + z * this.s; } wz(x, z) { return this.z - x * this.s + z * this.c; }
    solid(x, y, z, w, h, d, mat, o = {}) { return W.solid.add({ x: this.wx(x, z), y: this.y + y + h / 2, z: this.wz(x, z), hx: w / 2, hy: h / 2, hz: d / 2, yaw: this.yaw + (o.yaw || 0), mat, ...o.make }); }
    // Block standing on y. o: d detail, solid (default true at detail 0/1), yaw, skip faces, shade [low, high],
    // face {f:{slot,col,k}} per side, turn the grain, metal, glow.
    box(x, y, z, w, h, d, slot, col, o = {}) {
      const X = this.wx(x, z), Z = this.wz(x, z), Y = this.y + y, yaw = this.yaw + (o.yaw || 0), c = cos(yaw), s = sin(yaw), b = batch.bin(X, Z, o.d || 0), hx = w / 2, hz = d / 2, skip = o.skip || "", metal = o.metal ?? (slot === L.METAL || slot === L.PLATE ? .85 : 0), glow = o.glow || 0; b.room(24, 36);
      const ca = X * c - Z * s, cb = X * s + Z * c, lo = o.shade ? o.shade[0] : .9, hi = o.shade ? o.shade[1] : 1;
      for (let f = 0; f < 6; f++) { const tag = TAGS[f]; if (skip.includes(tag)) continue; const e = o.face?.[tag], sl = e?.slot ?? slot, B = bytes(e?.col ?? col), k = e?.k ?? 1, mt = e ? e.metal ?? (e.slot === undefined ? metal : 0) : metal, gw = e?.glow ?? glow, l = lo * k, u = hi * k, v = (px, py, pz, nx, ny, nz, sh, U, W_) => b.vert(X + px * c + pz * s, py, Z - px * s + pz * c, nx * c + nz * s, ny, -nx * s + nz * c, B, sh, sl, mt, gw, o.turn ? W_ : U, o.turn ? U : W_), y0 = Y, y1 = Y + h;
        if (f === 0) { v(-hx, y0, -hz, -1, 0, 0, l, cb - hz, y0); v(-hx, y0, hz, -1, 0, 0, l, cb + hz, y0); v(-hx, y1, hz, -1, 0, 0, u, cb + hz, y1); v(-hx, y1, -hz, -1, 0, 0, u, cb - hz, y1); }
        else if (f === 1) { v(hx, y0, hz, 1, 0, 0, l, cb + hz, y0); v(hx, y0, -hz, 1, 0, 0, l, cb - hz, y0); v(hx, y1, -hz, 1, 0, 0, u, cb - hz, y1); v(hx, y1, hz, 1, 0, 0, u, cb + hz, y1); }
        else if (f === 2) { const q = min(1, l * .55); v(-hx, y0, -hz, 0, -1, 0, q, ca - hx, cb - hz); v(hx, y0, -hz, 0, -1, 0, q, ca + hx, cb - hz); v(hx, y0, hz, 0, -1, 0, q, ca + hx, cb + hz); v(-hx, y0, hz, 0, -1, 0, q, ca - hx, cb + hz); }
        else if (f === 3) { v(-hx, y1, hz, 0, 1, 0, u, ca - hx, cb + hz); v(hx, y1, hz, 0, 1, 0, u, ca + hx, cb + hz); v(hx, y1, -hz, 0, 1, 0, u, ca + hx, cb - hz); v(-hx, y1, -hz, 0, 1, 0, u, ca - hx, cb - hz); }
        else if (f === 4) { v(hx, y0, -hz, 0, 0, -1, l, ca + hx, y0); v(-hx, y0, -hz, 0, 0, -1, l, ca - hx, y0); v(-hx, y1, -hz, 0, 0, -1, u, ca - hx, y1); v(hx, y1, -hz, 0, 0, -1, u, ca + hx, y1); }
        else { v(-hx, y0, hz, 0, 0, 1, l, ca - hx, y0); v(hx, y0, hz, 0, 0, 1, l, ca + hx, y0); v(hx, y1, hz, 0, 0, 1, u, ca + hx, y1); v(-hx, y1, hz, 0, 0, 1, u, ca - hx, y1); }
        b.quad(); }
      if (o.solid ?? (o.d || 0) < 2) return this.solid(x, y, z, w, h, d, o.mat ?? slot, o); return null;
    }
    // Any flat polygon in local metres, counter-clockwise from outside, colour per piece, no solid.
    face(P, slot, col, o = {}) {
      const a = P[0], e = [P[1][0] - a[0], P[1][1] - a[1], P[1][2] - a[2]], g = P[P.length - 1], q = [g[0] - a[0], g[1] - a[1], g[2] - a[2]]; let n = [e[1] * q[2] - e[2] * q[1], e[2] * q[0] - e[0] * q[2], e[0] * q[1] - e[1] * q[0]]; const nl = hypot(...n) || 1; n = n.map(v => v / nl); const el = hypot(...e) || 1, t = e.map(v => v / el), r = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]];
      const b = o.bin || batch.bin(this.wx(a[0], a[2]), this.wz(a[0], a[2]), o.d || 0), B = bytes(col), base = b.n, sh = o.shade ?? 1; b.room(P.length, P.length * 3); const flat = slot === L.GLASS;
      P.forEach((p, i) => { const U = p[0] * t[0] + p[1] * t[1] + p[2] * t[2], S = p[0] * r[0] + p[1] * r[1] + p[2] * r[2]; b.vert(this.wx(p[0], p[2]), this.y + p[1], this.wz(p[0], p[2]), n[0] * this.c + n[2] * this.s, n[1], -n[0] * this.s + n[2] * this.c, B, Array.isArray(sh) ? sh[i] : sh, slot, o.metal ?? 0, o.glow || 0, flat ? .5 : o.turn ? S : U, flat ? .5 : o.turn ? U : S); });
      for (let i = 1; i < P.length - 1; i++) { b.ix[b.m++] = base; b.ix[b.m++] = base + i; b.ix[b.m++] = base + i + 1; } return base;
    }
    // Put a finished Kit down. Its triangles go to the chunk of x,z.
    put(k, x, y, z, yaw = 0, d = 1) { const X = this.wx(x, z), Z = this.wz(x, z), Y = this.y + y, a = this.yaw + yaw, c = cos(a), s = sin(a), b = batch.bin(X, Z, d), n = k.p.length / 3, base = b.n; b.room(n, k.i.length); for (let i = 0; i < n; i++) { const px = k.p[i * 3], pz = k.p[i * 3 + 2], nx = k.n[i * 3], nz = k.n[i * 3 + 2], j = i * 4, sl = k.a[j]; b.vert(X + px * c + pz * s, Y + k.p[i * 3 + 1], Z - px * s + pz * c, nx * c + nz * s, k.n[i * 3 + 1], -nx * s + nz * c, [Math.sqrt(k.c[j]) * 255, Math.sqrt(k.c[j + 1]) * 255, Math.sqrt(k.c[j + 2]) * 255], min(1, k.c[j + 3]), sl, k.a[j + 1], k.a[j + 2], sl === L.GLASS ? .5 : k.u[i * 2] * span[sl], sl === L.GLASS ? .5 : k.u[i * 2 + 1] * span[sl]); } for (const i of k.i) b.ix[b.m++] = base + i; return this; }
    // A pane that can be shot out: x,z centre, facing yaw.
    pane(x, y, z, w, h, yaw = 0, o = {}) {
      const X = this.wx(x, z), Z = this.wz(x, z), b = batch.bin(X, Z, 3), c = cos(yaw), s = sin(yaw), hw = w / 2, at = b.n; this.face([[x - hw * c, y, z + hw * s], [x + hw * c, y, z - hw * s], [x + hw * c, y + h, z - hw * s], [x - hw * c, y + h, z + hw * s]], L.GLASS, o.col ?? 0x9fc0c4, { bin: b });
      const g = this.solid(x, y, z, w, h, .05, L.GLASS, { yaw, make: { hp: o.hp ?? 6, soft: true, walk: false } }); g.pane = { bin: b, at }; return g;
    }
    // Wall from (x0,z0) to (x1,z1) standing on y, h high. Outside is on the left of its back: walking +x, outside is +z.
    // open: [{at, w, y, h, kind: door|window|hole|shop, arch}] with at measured from the start to the middle.
    wall(x0, z0, x1, z1, y, h, o = {}) {
      const dx = x1 - x0, dz = z1 - z0, len = hypot(dx, dz), ux = dx / len, uz = dz / len, yaw = Math.atan2(-uz, ux), t = o.t ?? .25, slot = o.slot ?? L.STUCCO, col = o.col ?? 0xd8d0c0, d = o.d || 0, inK = o.inK ?? .92, low = o.low ?? .72, high = o.high ?? .97, face = { k: { slot: o.inSlot ?? L.STUCCO, col: o.inCol ?? 0xcfc8ba, k: inK, glow: o.inGlow ?? .12 } }, trim = o.trim ?? col; if (o.face2) face.f = { col, glow: o.face2 };
      const sh = v => mix(low, high, min(1, max(0, v / min(h, 2.4)))), piece = (a, b, v0, v1, skip) => { if (b - a < .02 || v1 - v0 < .02) return; const m = (a + b) / 2; this.box(x0 + ux * m, y + v0, z0 + uz * m, b - a, v1 - v0, t, slot, col, { yaw, face, d, skip, shade: [sh(v0), sh(v1)], turn: o.turn }); };
      const list = (o.open || []).filter(q => q.at - q.w / 2 > .04 && q.at + q.w / 2 < len - .04).sort((a, b) => a.at - b.at); let u = 0;
      for (const q of list) { const a = q.at - q.w / 2, b = q.at + q.w / 2, v0 = q.y || 0, v1 = min(h, v0 + q.h); if (a < u) continue; piece(u, a, 0, h, "b" + (o.top ? "" : "t")); piece(a, b, 0, v0, "blr"); piece(a, b, v1, h, "lr" + (o.top ? "" : "t")); u = b; this.dress(x0 + ux * q.at, y + v0, z0 + uz * q.at, yaw, t, q, trim, o, slot, col, sh(v1)); }
      piece(u, len, 0, h, "b" + (o.top ? "" : "t")); return this;
    }
    // Frames, sills, glass and arches round one opening.
    dress(x, y, z, yaw, t, q, trim, o, slot, col, sh) {
      const c = cos(yaw), s = sin(yaw), at = (a, w) => [x + a * c + w * s, z - a * s + w * c], bar = (a, v, w, sx, sy, sz, sl, cl, d, sk = "") => { const [X, Z] = at(a, w); this.box(X, y + v, Z, sx, sy, sz, sl, cl, { yaw, d, solid: false, skip: sk, shade: [.9, .95] }); }, w = q.w, h = q.h, kind = q.kind || "window", frame = q.frame ?? o.frame ?? 0x5a4a3a, bare = o.bare;
      if (q.arch) { const n = w < 1.3 ? 3 : 4, r = min(w / 2, h * .5), sp = [], T_ = t / 2 + .004; for (const e of [-1, 1]) for (const f of [1, -1]) { const P = [[e * w / 2, h]]; for (let i = 0; i <= n; i++) { const a = i / n * PI / 2; P.push([e * w / 2 * cos(a), h - r + r * sin(a) * (o.point ? 1 - .12 * sin(2 * a) : 1)]); } P.push([0, h]); let R = P.map(([a, v]) => { const [X, Z] = at(a, f * t / 2); return [X, y + v, Z]; }); if (e * f > 0) R.reverse(); const f0 = f > 0; this.fan(R, e * f > 0, f0 ? slot : o.inSlot ?? L.STUCCO, f0 ? col : o.inCol ?? 0xcfc8ba, (f0 ? 1 : .62) * sh, [f * s, 0, f * c], f0 || !o.inSlot || o.inGlow === 0 ? 0 : 1); }
        for (const e of [-1, 1]) for (let i = 0; i < n; i++) { const p = k => { const a = k / n * PI / 2; return [e * w / 2 * cos(a), h - r + r * sin(a) * (o.point ? 1 - .12 * sin(2 * a) : 1)]; }, A = p(i), B = p(i + 1), f = (P, k) => { const [X, Z] = at(P[0], k * t / 2); return [X, y + P[1], Z]; }; const R = [f(A, 1), f(A, -1), f(B, -1), f(B, 1)]; this.face(e > 0 ? R : R.reverse(), slot, col, { shade: .6, d: 1 }); } }
      if (kind === "door") { if (!bare) { const j = .09; bar(-w / 2 + j / 2, 0, 0, j, h, t + .06, L.TIMBER, frame, 1, "b"); bar(w / 2 - j / 2, 0, 0, j, h, t + .06, L.TIMBER, frame, 1, "b"); if (!q.arch) bar(0, h - j, 0, w, j, t + .06, L.TIMBER, frame, 1, "lr"); } }
      else if (kind !== "hole") {
        const g = .05, n = q.bars ?? max(1, Math.round(w / 1.15)), hh = q.arch ? h - min(w / 2, h * .5) * .55 : h; bar(0, 0, 0, w, g, .07, L.TIMBER, frame, 1, "lr"); bar(0, hh - g, 0, w, g, .07, L.TIMBER, frame, 1, "lr"); for (let i = 0; i <= n; i++) bar(mix(-w / 2 + g / 2, w / 2 - g / 2, i / n), 0, 0, g, hh, .07, L.TIMBER, frame, i && i < n ? 2 : 1, "tblr"); const [X, Z] = at(0, 0); if (!q.open) this.pane(X, y + g, Z, w - .04, hh - g * 2, yaw);
        // Curtains or a half-drawn blind behind the glass
        const r = hash(X * 13 + y * 3, Z * 7); if (kind === "window" && !bare && !q.arch && r > .3) { const P = (a, v) => { const [X, Z] = at(a, -t / 2 - .02); return [X, y + v, Z]; }, cl = [0xe6dfd0, 0xb9584a, 0x5f7f8c, 0xcdb27c][floor(r * 47) % 4], cloth = (a, b, v, u) => this.face([P(a, v), P(b, v), P(b, u), P(a, u)], L.SAIL, cl, { d: 1, shade: .85, glow: .08 }); if (r > .75) cloth(-w / 2, w / 2, h * .62, h + .04); else for (const e of [-1, 1]) cloth(e > 0 ? w * .34 : -w * .62, e > 0 ? w * .62 : -w * .34, -.1, h + .06); }
        if (kind === "window" && !bare) { bar(0, -.09, t / 2 + .05, w + .24, .09, .16, o.sillSlot ?? L.CONCRETE, trim, 1, "kb"); if (o.lintel) bar(0, h, t / 2 + .02, w + .3, .16, .07, o.sillSlot ?? L.CONCRETE, trim, 1, "k"); }
      }
      if (o.shutters !== undefined && kind === "window") for (const e of [-1, 1]) bar(e * (w * .75 + .02), .0, t / 2 + .03, w / 2 - .04, h, .045, L.PLANK, o.shutters, 1, "k");
      if (q.awning !== undefined) { const p = (a, v, k) => { const [X, Z] = at(a, k); return [X, y + v, Z]; }, W_ = w / 2 + .3, n = 4; for (let i = 0; i < n; i++) { const a = mix(-W_, W_, i / n), b = mix(-W_, W_, (i + 1) / n), cl = i % 2 ? 0xe6dfcf : q.awning; this.face([p(a, h + .1, t / 2 + 1.3), p(b, h + .1, t / 2 + 1.3), p(b, h + .55, t / 2), p(a, h + .55, t / 2)], L.SAIL, cl, { d: 1 }); this.face([p(a, h - .1, t / 2 + 1.3), p(b, h - .1, t / 2 + 1.3), p(b, h + .1, t / 2 + 1.3), p(a, h + .1, t / 2 + 1.3)], L.SAIL, cl, { d: 1, shade: .9 }); } }
    }
    fan(R, turned, slot, col, shade, n, lod = 0) { const b = batch.bin(this.wx(R[0][0], R[0][2]), this.wz(R[0][0], R[0][2]), lod), B = bytes(col), base = b.n; b.room(R.length, R.length * 3); for (const p of R) { const u = p[0] * n[2] - p[2] * n[0]; b.vert(this.wx(p[0], p[2]), this.y + p[1], this.wz(p[0], p[2]), n[0] * this.c + n[2] * this.s, 0, -n[0] * this.s + n[2] * this.c, B, shade, slot, 0, 0, u, p[1]); } const o = turned ? R.length - 1 : 0; for (let i = 1; i < R.length - 1; i++) { const q = (o + (turned ? -i : i) + R.length) % R.length, r = (o + (turned ? -i - 1 : i + 1) + R.length) % R.length; b.ix[b.m++] = base + o; b.ix[b.m++] = base + q; b.ix[b.m++] = base + r; } }
    // Slab with its top at y, cut round holes [x0,z0,x1,z1].
    slab(x0, z0, x1, z1, y, t, slot, col, o = {}) {
      let R = [[x0, z0, x1, z1]]; for (const [a, b, c, d] of o.holes || []) R = R.flatMap(r => { const [p, q, u, v] = r; if (a >= u || c <= p || b >= v || d <= q) return [r]; return [[p, q, u, max(q, b)], [p, min(v, d), u, v], [p, max(q, b), max(p, a), min(v, d)], [min(u, c), max(q, b), u, min(v, d)]].filter(k => k[2] - k[0] > .02 && k[3] - k[1] > .02); });
      for (const [a, b, c, d] of R) this.box((a + c) / 2, y - t, (b + d) / 2, c - a, t, d - b, slot, col, { d: o.d, skip: o.skip, turn: o.turn, glow: o.glow, shade: [1, o.shade ?? .92], face: { b: { glow: o.inGlow ?? 0, slot: o.under ?? L.STUCCO, col: o.underCol ?? 0xe2dccf, k: 1.6 }, ...(o.face || {}) } }); return this;
    }
    // Flight from low (x,z) running `run` metres toward dir (0 +z, 1 +x, 2 -z, 3 -x), w wide, rising h.
    stairs(x, z, dir, y, h, o = {}) {
      const run = o.run ?? 4.6, w = o.w ?? 1.3, yaw = dir * PI / 2, c = cos(yaw), s = sin(yaw), at = (a, b) => [x + a * c + b * s, z - a * s + b * c], n = o.n ?? Math.round(h / .19), slot = o.slot ?? L.CONCRETE, col = o.col ?? 0xa8a39a, sh = o.shade ?? .7, P = (a, v, b) => { const [X, Z] = at(a, b); return [X, y + v, Z]; }, hw = w / 2;
      const [mx, mz] = at(0, run / 2); this.solid(mx, y, mz, w, h, run, slot, { yaw, make: { ramp: true } });
      for (let i = 0; i < n; i++) { const b0 = i / n * run, b1 = (i + 1) / n * run, v0 = i / n * h, v1 = (i + 1) / n * h; this.face([P(hw, v0, b0), P(-hw, v0, b0), P(-hw, v1, b0), P(hw, v1, b0)], slot, col, { d: 1, shade: sh * .8 }); this.face([P(-hw, v1, b1), P(hw, v1, b1), P(hw, v1, b0), P(-hw, v1, b0)], slot, col, { d: 1, shade: sh }); for (const e of [-1, 1]) { const q = [P(e * hw, 0, b0), P(e * hw, 0, b1), P(e * hw, v1, b1), P(e * hw, v1, b0)]; this.face(e > 0 ? q.reverse() : q, slot, col, { d: 1, shade: sh * .8 }); } }
      if (o.rail) for (const e of o.rail === true ? [-1, 1] : [o.rail]) { const a = e * (hw - .04), m = L.METAL, cl = o.railCol ?? 0x3c4044; for (let i = 0; i <= 3; i++) { const [X, Z] = at(a, run * i / 3); this.box(X, y + h * i / 3, Z, .05, .95, .05, m, cl, { yaw, d: 1, solid: false, skip: "b" }); } const q = (v, k) => P(a + k * .03, v, 0), A = P(a, .95, 0), B = P(a, h + .95, run), u = (p, k) => [p[0], p[1] + k, p[2]]; this.face([u(A, 0), u(B, 0), u(B, .06), u(A, .06)], m, cl, { d: 1, metal: .6 }); }
      return this;
    }
    // Low solid edge round a flat roof, with gaps [side, at, width].
    parapet(x0, z0, x1, z1, y, h, slot, col, o = {}) { const t = o.t ?? .22, S = { s: [x0, z1 - t / 2, x1, z1 - t / 2], n: [x1, z0 + t / 2, x0, z0 + t / 2], e: [x1 - t / 2, z1 - t, x1 - t / 2, z0 + t], w: [x0 + t / 2, z0 + t, x0 + t / 2, z1 - t] }; for (const k of o.sides || "snew") { const gaps = (o.gaps || []).filter(g => g[0] === k).map(g => ({ at: hypot(S[k][2] - S[k][0], S[k][3] - S[k][1]) / 2 + g[1], w: g[2], y: 0, h: 9, kind: "hole" })); this.wall(...S[k], y, h, { t, slot, col, inSlot: slot, inCol: col, inK: .9, inGlow: 0, open: gaps, top: true, low: .9, bare: true }); } return this; }
    rail(x0, z0, x1, z1, y, o = {}) { const len = hypot(x1 - x0, z1 - z0), yaw = Math.atan2(-(z1 - z0), x1 - x0), n = max(1, Math.round(len / 1.4)), col = o.col ?? 0x3a3f44, sl = o.slot ?? L.METAL; for (let i = 0; i <= n; i++) this.box(mix(x0, x1, i / n), y, mix(z0, z1, i / n), .05, 1, .05, sl, col, { yaw, d: 1, solid: false, skip: "b" }); for (const v of [.5, .97]) this.box((x0 + x1) / 2, y + v, (z0 + z1) / 2, len, .05, .05, sl, col, { yaw, d: 1, solid: false, skip: "lr" }); this.solid((x0 + x1) / 2, y, (z0 + z1) / 2, len, 1.02, .08, sl, { yaw, make: { soft: true, walk: false } }); return this; }
    column(x, z, y, h, r, slot, col, o = {}) { if (o.square) return this.box(x, y, z, r * 2, h, r * 2, slot, col, { skip: "bt", shade: [.75, .92], ...o }), this; const k = new W.Kit(), n = o.n ?? 8; k.lathe([[r * 1.0, 0], [r * (o.top ?? .9), h]], slot, col, { n, metal: o.metal ?? 0, shade: p => p[1] < .1 ? .7 : .95 }); if (o.cap) k.box(0, h - .12, 0, r * 2.7, .24, r * 2.7, slot, o.capCol ?? col).box(0, .1, 0, r * 2.6, .2, r * 2.6, slot, o.capCol ?? col); this.put(k, x, y, z, 0, 0); this.solid(x, y, z, r * 1.8, h, r * 1.8, slot); return this; }
    // Pitched roof over a rectangle: ridge along x (axis 0) or z (axis 1).
    gable(x0, z0, x1, z1, y, rise, axis, o = {}) {
      const over = o.over ?? .45, slot = o.slot ?? L.TILE, col = o.col ?? 0x8d4a34, end = o.end ?? L.STUCCO, endCol = o.endCol ?? 0xd8d0c0, w = axis ? x1 - x0 : z1 - z0, l = axis ? z1 - z0 : x1 - x0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, q = (a, v, b) => axis ? [cx + a, y + v, cz + b] : [cx + b, y + v, cz - a], h = w / 2 + over, drop = rise * over / (w / 2), e = l / 2 + (o.gableOver ?? .3);
      for (const s of [-1, 1]) { const top = [q(s * h, -drop, s * e), q(s * h, -drop, -s * e), q(0, rise, -s * e), q(0, rise, s * e)]; this.face(top, slot, col, { shade: [.85, .85, 1, 1] }); this.face(top.map(p => [p[0], p[1] - .12, p[2]]).reverse(), L.TIMBER, 0x6b5a46, { shade: .5, d: 1 }); this.face([q(s * h, -drop - .12, s * e), q(s * h, -drop - .12, -s * e), q(s * h, -drop + .02, -s * e), q(s * h, -drop + .02, s * e)], L.TIMBER, o.fascia ?? 0xe8e2d4, { d: 1 });
        const g = [q(-w / 2 * s, 0, s * l / 2), q(w / 2 * s, 0, s * l / 2), q(0, rise, s * l / 2)]; this.face(g, end, endCol, { shade: .92 }); for (const f of [-1, 1]) { const a = [q(f * h, -drop - .12, s * e), q(f * h, -drop + .03, s * e), q(0, rise + .03, s * e), q(0, rise - .12, s * e)]; this.face(f * s > 0 ? a : a.reverse(), L.TIMBER, o.fascia ?? 0xe8e2d4, { d: 1 }); }
        const [sx, , sz] = q(s * w / 4, 0, 0); this.solid(sx, y, sz, l, rise, w / 2, slot, { yaw: (axis ? (s > 0 ? -PI / 2 : PI / 2) : (s > 0 ? 0 : PI)), make: { ramp: true } }); }
      return this;
    }
    // Hipped roof whose eaves sweep up at the corners: Jade Coast.
    sweep(x0, z0, x1, z1, y, rise, o = {}) {
      const over = o.over ?? 1, col = o.col ?? 0x3f5a58, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0, long = w >= d, hx = w / 2 + over, hz = d / 2 + over, rl = max(.5, (long ? w - d : d - w) / 2 + min(w, d) * .22), R = long ? [rl, 0] : [0, rl], n = 4, lift = o.lift ?? .55, k = new W.Kit(), edge = (ax, az, bx, bz, ra, rb) => {
        k.grid((u, v) => { const ex = mix(ax, bx, u), ez = mix(az, bz, u), up = abs(u * 2 - 1) ** 3 * lift, tx = mix(ra[0], rb[0], u), tz = mix(ra[1], rb[1], u), q = v ** 1; return [mix(ex, tx, q), rise * v ** 1.45 + up * (1 - v) ** 2 - .12, mix(ez, tz, q)]; }, n, 3, L.TILE, col, { shade: p => p[1] > 0 ? 1 : .9 }); k.grid((u, v) => { const ex = mix(ax, bx, u), ez = mix(az, bz, u), up = abs(u * 2 - 1) ** 3 * lift; return [ex, up - .12 - v * .16, ez]; }, n, 1, L.TIMBER, o.trim ?? 0x7a2f26, { flip: true });
      }; edge(-hx, hz, hx, hz, [-R[0], R[1]], [R[0], R[1]]); edge(hx, -hz, -hx, -hz, [R[0], -R[1]], [-R[0], -R[1]]); edge(hx, hz, hx, -hz, [R[0], R[1]], [R[0], -R[1]]); edge(-hx, -hz, -hx, hz, [-R[0], -R[1]], [-R[0], R[1]]); this.put(k, cx, y, cz, 0, 0);
      this.face([[x0 - over, y - .14, z0 - over], [x1 + over, y - .14, z0 - over], [x1 + over, y - .14, z1 + over], [x0 - over, y - .14, z1 + over]], L.TIMBER, 0x6a4a36, { shade: .5, d: 0 }); const rd = new W.Kit(); long ? rd.box(0, 0, 0, rl * 2 + .5, .26, .24, L.TILE, 0x4a5452) : rd.box(0, 0, 0, .24, .26, rl * 2 + .5, L.TILE, 0x4a5452); this.put(rd, cx, y + rise - .02, cz, 0, 1); this.solid(cx, y - .1, cz, w + over * 1.6, rise * .45, d + over * 1.6, L.TILE); this.solid(cx, y + rise * .35, cz, (long ? rl * 2 : w * .4) + w * .2, rise * .6, (long ? d * .4 : rl * 2) + d * .1, L.TILE); return this;
    }
  }
  // A pane is gone: take its solid away and fold its drawing up.
  function smash(c) { if (c.gone) return; W.solid.remove(c); const p = c.pane; if (p?.bin.mesh) { const a = p.bin.mesh.geometry.attributes.position; for (let i = 0; i < 4; i++) a.setXYZ(p.at + i, 0, -500, 0); a.addUpdateRange?.(p.at * 3, 12); a.needsUpdate = true; } W.emit("smash", c); }
  return { batch, Build, smash };
})());
