// Modelling kit: shapes with a surface layer, a colour and baked shade, all drawn by one material.
// Vertex data is packed to 32 bytes, so whole streets fit in a handful of draws.
Object.assign(W, (() => {
  const { PI, tau, sin, cos, abs, min, max, hypot, V } = W;
  const L = Object.fromEntries(sheetPack.names.map((n, i) => [n, i]));
  // Metres covered by one repeat of each layer, in the order of sheetPack.names.
  const span = [1.35, .9, 1.9, 1, 3, .16, .52, 1.25, 2.2, 1.8, 1.55, 1, 2.4, 1.6, 1, 1.5, .8, 3, 1.2, 1.6, 2.4, 4, 3, 1.6, 2.6, 3.2, 1.2, 1.4, 1.1];
  const tone = new T.Color(), lin = c => { tone.set(c); return [tone.r, tone.g, tone.b]; };
  const dist = (a, b) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  function derive(pts, idx) { const N = pts.map(() => [0, 0, 0]); for (let k = 0; k < idx.length; k += 3) { const a = idx[k], b = idx[k + 1], c = idx[k + 2], A = pts[a], B = pts[b], C = pts[c], e = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], f = [C[0] - A[0], C[1] - A[1], C[2] - A[2]], q = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; for (const j of [a, b, c]) for (let i = 0; i < 3; i++) N[j][i] += q[i]; } for (const q of N) if (!q[0] && !q[1] && !q[2]) q[1] = 1; return N; }
  const corners = []; for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) corners.push([x, y, z]);
  class Kit {
    constructor() { this.p = []; this.n = []; this.c = []; this.a = []; this.u = []; this.i = []; this.m = new T.Matrix4(); this.stack = []; this.shade = 1; this.glow = 0; this.sway = 0; }
    at(x, y, z, rx = 0, ry = 0, rz = 0, s = 1) { this.stack.push(this.m.clone()); this.m.multiply(new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, "YXZ")), Array.isArray(s) ? V(...s) : V(s, s, s))); return this; }
    pop() { this.m = this.stack.pop(); return this; }
    // The one way in: points, triangles, texture metres, layer, colour (one, or one per point).
    patch(pts, idx, uv, layer, col, o = {}) {
      const base = this.p.length / 3, q = V(), N = o.normals || derive(pts, idx), nm = new T.Matrix3().getNormalMatrix(this.m), many = Array.isArray(col), one = many ? null : lin(col), glow = o.glow ?? this.glow, sh = o.shade ?? this.shade;
      for (let k = 0; k < pts.length; k++) {
        q.set(...pts[k]).applyMatrix4(this.m); this.p.push(q.x, q.y, q.z); q.set(...N[k]).applyMatrix3(nm).normalize(); this.n.push(q.x, q.y, q.z);
        const c = many ? lin(col[k]) : one; this.c.push(c[0], c[1], c[2], typeof sh === "function" ? sh(pts[k]) : sh); this.a.push(layer, o.metal ?? 0, glow, o.sway ? o.sway(pts[k]) : this.sway); this.u.push(uv[k][0] / span[layer], uv[k][1] / span[layer]);
      }
      const turned = this.m.determinant() < 0; for (let k = 0; k < idx.length; k += 3) turned ? this.i.push(base + idx[k], base + idx[k + 2], base + idx[k + 1]) : this.i.push(base + idx[k], base + idx[k + 1], base + idx[k + 2]); return this;
    }
    // Block centred on x,y,z. bevel 0 is 12 triangles, otherwise the edges catch light (44).
    // skip: string of faces to leave out, e.g. "b" bottom, "t" top, "lrfk" sides (x-,x+,z+,z-).
    box(x, y, z, w, h, d, layer, col, o = {}) {
      const H = [w / 2, h / 2, d / 2], b = o.bevel || 0, pts = [], N = [], uv = [], idx = [], c = [x, y, z], skip = o.skip || "", tag = [["l", "r"], ["b", "t"], ["k", "f"]], ox = o.uv || [0, 0];
      const at = {}; for (let f = 0; f < 3; f++) for (const s of [-1, 1]) { if (!b && skip.includes(tag[f][(s + 1) / 2])) continue; const [g, e] = f === 0 ? [2, 1] : f === 1 ? [0, 2] : [0, 1], q = []; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const v = []; v[f] = s * H[f]; v[g] = i * (H[g] - b); v[e] = j * (H[e] - b); const n = [0, 0, 0]; n[f] = s; const sg = []; sg[f] = s; sg[g] = i; sg[e] = j; at[sg + "," + f] = pts.length; q.push(pts.length); pts.push([v[0] + x, v[1] + y, v[2] + z]); N.push(n); const U = v[g] + c[g] + ox[0], Y = v[e] + c[e] + ox[1]; uv.push(o.turn ? [Y, U] : [U, Y]); } const out = (f === 0 ? -1 : f === 1 ? -1 : 1) * s > 0; out ? idx.push(q[0], q[1], q[2], q[0], q[2], q[3]) : idx.push(q[0], q[2], q[1], q[0], q[3], q[2]); }
      if (b) { const face = (a, B, C, want) => { const [A, P, Q] = [pts[a], pts[B], pts[C]], n = [(P[1] - A[1]) * (Q[2] - A[2]) - (P[2] - A[2]) * (Q[1] - A[1]), (P[2] - A[2]) * (Q[0] - A[0]) - (P[0] - A[0]) * (Q[2] - A[2]), (P[0] - A[0]) * (Q[1] - A[1]) - (P[1] - A[1]) * (Q[0] - A[0])]; n[0] * want[0] + n[1] * want[1] + n[2] * want[2] > 0 ? idx.push(a, B, C) : idx.push(a, C, B); };
        for (let e = 0; e < 3; e++) { const [f, g] = [0, 1, 2].filter(k => k !== e); for (const s of [-1, 1]) for (const r of [-1, 1]) { const I = (l, k) => { const v = []; v[e] = l; v[f] = s; v[g] = r; return at[v + "," + k]; }, w_ = [0, 0, 0]; w_[f] = s; w_[g] = r; face(I(-1, f), I(1, f), I(1, g), w_); face(I(-1, f), I(1, g), I(-1, g), w_); } }
        for (const s of corners) face(at[s + ",0"], at[s + ",1"], at[s + ",2"], s); }
      return this.patch(pts, idx, uv, layer, col, { metal: +(layer === L.METAL || layer === L.PLATE) * .9, normals: N, ...o });
    }
    // f(u,v) over a grid of nu by nv cells. wrap joins the u seam smoothly.
    grid(f, nu, nv, layer, col, o = {}) {
      const S = [], pts = [], uv = [], cs = [], idx = [], many = typeof col === "function"; for (let j = 0; j <= nv; j++) { const r = []; for (let i = 0; i <= nu; i++) r.push(f(i / nu, j / nv)); S.push(r); }
      const mid = S[nv >> 1], mu = nu >> 1, su = [0], sv = [0]; for (let i = 1; i <= nu; i++) su.push(su[i - 1] + dist(mid[i], mid[i - 1])); for (let j = 1; j <= nv; j++) sv.push(sv[j - 1] + dist(S[j][mu], S[j - 1][mu]));
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { pts.push(S[j][i]); uv.push(o.uv ? o.uv(i / nu, j / nv, S[j][i]) : o.turn ? [sv[j], su[i]] : [su[i], sv[j]]); if (many) cs.push(col(i / nu, j / nv, S[j][i])); if (i < nu && j < nv && !(o.skip && o.skip(i, j))) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; o.flip ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c); } }
      const N = derive(pts, idx); if (o.wrap) for (let j = 0; j <= nv; j++) { const a = j * (nu + 1), b = a + nu; N[a] = N[b] = [0, 1, 2].map(k => N[a][k] + N[b][k]); }
      return this.patch(pts, idx, uv, layer, many ? cs : col, { metal: +(layer === L.METAL || layer === L.PLATE) * .9, ...o, skip: undefined, uv: undefined, normals: N });
    }
    tube(path, r, layer, col, o = {}) {
      const curve = path.length > 2 && !o.straight ? new T.CatmullRomCurve3(path.map(p => V(...p)), !!o.closed) : path.length === 2 ? new T.LineCurve3(V(...path[0]), V(...path[1])) : (() => { const c = new T.CurvePath(); for (let i = 1; i < path.length; i++) c.add(new T.LineCurve3(V(...path[i - 1]), V(...path[i]))); return c; })();
      const seg = o.seg ?? (path.length > 2 ? path.length * 3 : 1), n = o.n ?? 8, F = T.Curve.prototype.computeFrenetFrames.call(curve, seg, !!o.closed), R = typeof r === "function" ? r : () => r, size = curve.getLength(), C = Array.from({ length: seg + 1 }, (_, i) => curve.getPointAt(i / seg));
      this.grid((u, v) => { const i = Math.round(v * seg), a = u * tau, q = C[i], k = R(v), A = F.normals[i], B = F.binormals[i], c = k * cos(a), s = k * sin(a) * (o.flat ?? 1); return [q.x + A.x * c + B.x * s, q.y + A.y * c + B.y * s, q.z + A.z * c + B.z * s]; }, n, seg, layer, col, { wrap: true, ...o, uv: (u, v) => [v * size, u * tau * max(.02, R(v))] });
      if (o.cap !== false && !o.closed) for (const v of [0, 1]) if (R(v) > .003) { const i = v * seg, q = C[i], d = F.tangents[i], s = v ? 1 : -1, pts = [[q.x, q.y, q.z]], idx = [], N = [[d.x * s, d.y * s, d.z * s]], k = R(v); for (let j = 0; j < n; j++) { const a = j / n * tau, c = k * cos(a), w = k * sin(a) * (o.flat ?? 1), A = F.normals[i], B = F.binormals[i]; pts.push([q.x + A.x * c + B.x * w, q.y + A.y * c + B.y * w, q.z + A.z * c + B.z * w]); N.push(N[0]); v ? idx.push(0, 1 + j, 1 + (j + 1) % n) : idx.push(0, 1 + (j + 1) % n, 1 + j); } this.patch(pts, idx, pts.map(p => [p[0], p[1] + p[2]]), layer, typeof col === "function" ? col(0, v, pts[0]) : col, { metal: +(layer === L.METAL || layer === L.PLATE) * .9, ...o, uv: undefined, normals: N }); }
      return this;
    }
    // Profile of [radius, height] turned about y. A repeated point makes a crease.
    lathe(P, layer, col, o = {}) {
      const n = o.n ?? 16, runs = []; let run = [P[0]]; for (let i = 1; i < P.length; i++) { if (P[i][0] === P[i - 1][0] && P[i][1] === P[i - 1][1]) { runs.push(run); run = [P[i]]; } else run.push(P[i]); } runs.push(run);
      for (const r of runs) if (r.length > 1) this.grid((u, v) => { const [k, h] = r[Math.round(v * (r.length - 1))], a = -u * tau; return [k * cos(a), h, k * sin(a) * (o.depth ?? 1)]; }, n, r.length - 1, layer, col, { wrap: true, ...o }); return this;
    }
    // Hard-edged round bar from y0 to y1 standing at x,z.
    drum(x, y, z, r, h, layer, col, o = {}) { return this.at(x, y, z, o.rx || 0, o.ry || 0, o.rz || 0).lathe([[0, 0], [r, 0], [r, 0], [r * (o.top ?? 1), h], [r * (o.top ?? 1), h], [0, h]], layer, col, o).pop(); }
    ball(x, y, z, r, layer, col, o = {}) { const [a, b, c] = Array.isArray(r) ? r : [r, r, r], m = o.m ?? 8; return this.at(x, y, z).lathe(Array.from({ length: m + 1 }, (_, i) => { const q = i / m * PI; return [max(0, a * sin(q)), -b * cos(q)]; }), layer, col, { n: 12, depth: c / a, ...o }).pop(); }
    // Flat polygon, fanned from the first corner. Counter-clockwise seen from outside.
    face(pts, layer, col, o = {}) { const a = V(...pts[0]), e = V(...pts[1]).sub(a), N = V().crossVectors(e, V(...pts.at(-1)).sub(a)).normalize(), U = e.normalize(), Q = V().crossVectors(N, U), idx = []; for (let i = 1; i < pts.length - 1; i++) idx.push(0, i, i + 1); return this.patch(pts, idx, pts.map(p => { const q = V(...p); return o.turn ? [q.dot(Q), q.dot(U)] : [q.dot(U), q.dot(Q)]; }), layer, col, { metal: +(layer === L.METAL || layer === L.PLATE) * .9, ...o, normals: pts.map(() => N.toArray()) }); }
    // Outline [[x,y]...] (counter-clockwise) given a thickness along z: receivers, blades, signs.
    slab(P, z0, z1, layer, col, o = {}) {
      const tri = T.ShapeUtils.triangulateShape(P.map(p => new T.Vector2(...p)), []), n = P.length, b = o.bevel || 0, m = { metal: +(layer === L.METAL || layer === L.PLATE) * .9, ...o }; const inset = b ? P.map((p, i) => { const A = P[(i + n - 1) % n], B = P[(i + 1) % n], e1 = [p[0] - A[0], p[1] - A[1]], e2 = [B[0] - p[0], B[1] - p[1]], l1 = hypot(...e1) || 1, l2 = hypot(...e2) || 1, nx = -(e1[1] / l1 + e2[1] / l2), ny = e1[0] / l1 + e2[0] / l2, l = hypot(nx, ny) || 1; return [p[0] + nx / l * b, p[1] + ny / l * b]; }) : P;
      for (const [z, s] of [[z0, -1], [z1, 1]]) this.patch(inset.map(p => [p[0], p[1], z]), tri.flatMap(t => s > 0 ? t : [t[0], t[2], t[1]]), P, layer, col, { ...m, normals: P.map(() => [0, 0, s]) });
      const ring = (A, za, B, zb) => { for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.face([[...A[i], za], [...A[j], za], [...B[j], zb], [...B[i], zb]].reverse(), layer, col, m); } };
      ring(P, z0 + b, P, z1 - b); if (b) { ring(inset, z0, P, z0 + b); ring(P, z1 - b, inset, z1); } return this;
    }
    add(k, m = null) { const base = this.p.length / 3, q = V(), M = m ? this.m.clone().multiply(m) : this.m, nm = new T.Matrix3().getNormalMatrix(M); for (let i = 0; i < k.p.length; i += 3) { q.set(k.p[i], k.p[i + 1], k.p[i + 2]).applyMatrix4(M); this.p.push(q.x, q.y, q.z); q.set(k.n[i], k.n[i + 1], k.n[i + 2]).applyMatrix3(nm).normalize(); this.n.push(q.x, q.y, q.z); } for (const c of ["c", "a", "u"]) for (const v of k[c]) this[c].push(v); for (const v of k.i) this.i.push(base + v); return this; }
    get size() { return this.i.length / 3; }
    geometry() { return pack(this); }
    mesh(m = W.solidMat) { const o = new T.Mesh(this.geometry(), m); o.castShadow = o.receiveShadow = true; return o; }
  }
  function pack(k) {
    const n = k.p.length / 3, N = new Int8Array(n * 4), C = new Uint8Array(n * 4), A = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { for (let j = 0; j < 3; j++) { N[i * 4 + j] = Math.round(k.n[i * 3 + j] * 127); C[i * 4 + j] = Math.round(Math.sqrt(min(1, max(0, k.c[i * 4 + j]))) * 255); } C[i * 4 + 3] = Math.round(min(1, max(0, k.c[i * 4 + 3])) * 255); A[i * 4] = k.a[i * 4]; for (let j = 1; j < 4; j++) A[i * 4 + j] = Math.round(min(1, max(0, k.a[i * 4 + j])) * 255); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array(k.p), 3)); g.setAttribute("normal", new T.BufferAttribute(N, 4, true)); g.setAttribute("dye", new T.BufferAttribute(C, 4, true)); g.setAttribute("aux", new T.BufferAttribute(A, 4)); g.setAttribute("uv", new T.BufferAttribute(new Float32Array(k.u), 2));
    g.setIndex(new T.BufferAttribute(n > 65535 ? new Uint32Array(k.i) : new Uint16Array(k.i), 1)); g.computeBoundingSphere(); return g;
  }
  return { L, Kit, pack, span };
})());
