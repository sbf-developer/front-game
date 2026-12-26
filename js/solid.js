// What is solid. The land is a height grid; everything built is a box that may be turned about y,
// or a ramp. Bullets, sight, feet and wheels all ask here, so sixty soldiers cost little.
W.solid = (() => {
  const { floor, min, max, abs, hypot, sqrt } = Math, CELL = 8, grid = new Map(), key = (a, b) => (a + 4096) * 8192 + b + 4096; let stamp = 1; const all = new Set();
  // c: x,y,z centre; hx,hy,hz half sizes; yaw; mat = layer; ramp: top falls from +z (high) to -z (low); hp breaks it; soft: seen and shot through; tag: owner
  function add(o) {
    const c = { x: 0, y: 0, z: 0, hx: .5, hy: .5, hz: .5, yaw: 0, mat: 0, ramp: false, hp: 0, soft: false, walk: true, tag: null, seen: 0, cells: [], ...o }; place(c); all.add(c); return c;
  }
  function place(c) { c.c = Math.cos(c.yaw); c.s = Math.sin(c.yaw); const ex = abs(c.c) * c.hx + abs(c.s) * c.hz, ez = abs(c.s) * c.hx + abs(c.c) * c.hz; c.ex = ex; c.ez = ez; const a0 = floor((c.x - ex) / CELL), a1 = floor((c.x + ex) / CELL), b0 = floor((c.z - ez) / CELL), b1 = floor((c.z + ez) / CELL); for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) { const k = key(a, b); let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(c); c.cells.push(l); } }
  function lift(c) { for (const l of c.cells) { const i = l.indexOf(c); if (i >= 0) { l[i] = l[l.length - 1]; l.pop(); } } c.cells.length = 0; }
  const remove = c => { lift(c); all.delete(c); c.gone = true; }, move = (c, x, y, z, yaw = c.yaw) => { lift(c); c.x = x; c.y = y; c.z = z; c.yaw = yaw; place(c); };
  const topAt = (c, lz) => c.ramp ? c.y - c.hy + (max(-c.hz, min(c.hz, lz)) + c.hz) / (2 * c.hz) * 2 * c.hy : c.y + c.hy;
  function near(x, z, r, f) { const s = ++stamp, a0 = floor((x - r) / CELL), a1 = floor((x + r) / CELL), b0 = floor((z - r) / CELL), b1 = floor((z + r) / CELL); for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) { const l = grid.get(key(a, b)); if (l) for (let i = 0; i < l.length; i++) { const c = l[i]; if (c.seen !== s) { c.seen = s; if (f(c) === false) return; } } } }
  // Highest thing to stand on at x,z that is no higher than y. Returns -Infinity over water-free void.
  function floorAt(x, z, y, r = .16, skip) { let h = W.height(x, z), on = null; if (h > y) h = min(h, y + 3); near(x, z, r, c => { if (!c.walk || c.tag === skip && skip) return; const dx = x - c.x, dz = z - c.z, lx = dx * c.c - dz * c.s, lz = dx * c.s + dz * c.c; if (abs(lx) > c.hx + r || abs(lz) > c.hz + r) return; const t = topAt(c, lz); if (t <= y && t > h) { h = t; on = c; } }); floorAt.on = on; return h; }
  // Move an upright body: b {x,y,z,r,h,vy,ground}. Slides along walls, climbs steps, follows ramps.
  function walk(b, dx, dz, dt, o = {}) {
    const n = max(1, Math.ceil(hypot(dx, dz) / .22)), STEP = o.step ?? .5; b.hit = false;
    for (let i = 0; i < n; i++) { b.x += dx / n; b.z += dz / n; for (let k = 0; k < 3; k++) { let pushed = false; near(b.x, b.z, b.r, c => { if (c.tag === b && b || c.ghost) return; const ddx = b.x - c.x, ddz = b.z - c.z, lx = ddx * c.c - ddz * c.s, lz = ddx * c.s + ddz * c.c; if (abs(lx) >= c.hx + b.r || abs(lz) >= c.hz + b.r) return; const t = topAt(c, lz + (c.ramp ? b.r : 0)); if (t <= b.y + STEP && c.walk || c.y - c.hy >= b.y + b.h || t <= b.y + .02) return;
        const qx = max(-c.hx, min(c.hx, lx)), qz = max(-c.hz, min(c.hz, lz)); let px = lx - qx, pz = lz - qz, d = hypot(px, pz), push; if (d > 1e-6) { if (d >= b.r) return; push = (b.r - d) / d; px *= push; pz *= push; } else { const ax = c.hx - abs(lx), az = c.hz - abs(lz); if (ax < az) { px = (ax + b.r) * (lx < 0 ? -1 : 1); pz = 0; } else { pz = (az + b.r) * (lz < 0 ? -1 : 1); px = 0; } }
        b.x += px * c.c + pz * c.s; b.z += -px * c.s + pz * c.c; pushed = true; b.hit = c; }); if (!pushed) break; } }
    const g = floorAt(b.x, b.z, b.y + STEP, b.r * .55), was = b.ground; b.on = floorAt.on; b.vy -= 19 * dt; let y = b.y + b.vy * dt;
    if (b.vy > 0) near(b.x, b.z, b.r * .7, c => { const ddx = b.x - c.x, ddz = b.z - c.z, lx = ddx * c.c - ddz * c.s, lz = ddx * c.s + ddz * c.c; if (c.ghost || abs(lx) > c.hx + b.r * .7 || abs(lz) > c.hz + b.r * .7) return; const u = c.y - c.hy; if (u >= b.y + b.h - .1 && u < y + b.h) { y = u - b.h; b.vy = 0; } });
    if (y <= g || was && b.vy <= 0 && b.y - g < STEP * .9 && !b.air) { b.fall = b.vy; y = g; b.vy = 0; b.ground = true; } else b.ground = false; b.y = y; return b;
  }
  const hit = { t: 0, x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, mat: 0, solid: null, out: 0 };
  // One box against a ray. Returns entry distance or -1; leaves the exit in slab.out, the face in slab.f.
  function slab(c, ox, oy, oz, dx, dy, dz, far) {
    const px = ox - c.x, pz = oz - c.z, lx = px * c.c - pz * c.s, lz = px * c.s + pz * c.c, ux = dx * c.c - dz * c.s, uz = dx * c.s + dz * c.c, ly = oy - c.y; let a = 0, b = far, f = 0;
    if (abs(ux) < 1e-9) { if (abs(lx) > c.hx) return -1; } else { const i = 1 / ux; let p = (-c.hx - lx) * i, q = (c.hx - lx) * i, s = -1; if (p > q) { const w = p; p = q; q = w; s = 1; } if (p > a) { a = p; f = s; } if (q < b) b = q; if (a > b) return -1; }
    if (abs(dy) < 1e-9) { if (abs(ly) > c.hy) return -1; } else { const i = 1 / dy; let p = (-c.hy - ly) * i, q = (c.hy - ly) * i, s = -2; if (p > q) { const w = p; p = q; q = w; s = 2; } if (p > a) { a = p; f = s; } if (q < b) b = q; if (a > b) return -1; }
    if (abs(uz) < 1e-9) { if (abs(lz) > c.hz) return -1; } else { const i = 1 / uz; let p = (-c.hz - lz) * i, q = (c.hz - lz) * i, s = -3; if (p > q) { const w = p; p = q; q = w; s = 3; } if (p > a) { a = p; f = s; } if (q < b) b = q; if (a > b) return -1; }
    if (c.ramp) { const k = c.hy / c.hz, v = ly - lz * k, w = dy - uz * k; if (abs(w) < 1e-9) { if (v > 0) return -1; } else { const q = -v / w; if (w < 0) { if (q > a) { a = q; f = 4; } } else if (q < b) b = q; if (a > b) return -1; } }
    slab.out = b; slab.f = f; return a;
  }
  function face(c, f, o) { const s = f < 0 ? -1 : 1; if (f === 1 || f === -1) { o.nx = s * c.c; o.ny = 0; o.nz = -s * c.s; } else if (f === 2 || f === -2) { o.nx = 0; o.ny = s; o.nz = 0; } else if (f === 3 || f === -3) { o.nx = s * c.s; o.ny = 0; o.nz = s * c.c; } else { const l = hypot(c.hy, c.hz), a = -c.hy / l; o.nx = a * c.s; o.ny = c.hz / l; o.nz = a * c.c; } }
  // First thing along a ray (direction of length 1). o.sight skips soft things and glass; o.skip a tag.
  function ray(ox, oy, oz, dx, dy, dz, far, o = {}) {
    let best = far, got = null, gf = 0, out = 0; const s = ++stamp; let a = floor(ox / CELL), b = floor(oz / CELL); const sa = dx > 0 ? 1 : -1, sb = dz > 0 ? 1 : -1, ta = abs(dx) < 1e-9 ? Infinity : CELL / abs(dx), tb = abs(dz) < 1e-9 ? Infinity : CELL / abs(dz); let na = abs(dx) < 1e-9 ? Infinity : ((dx > 0 ? (a + 1) * CELL - ox : ox - a * CELL)) / abs(dx), nb = abs(dz) < 1e-9 ? Infinity : ((dz > 0 ? (b + 1) * CELL - oz : oz - b * CELL)) / abs(dz), from = 0;
    while (from < best) { const l = grid.get(key(a, b)); if (l) for (let i = 0; i < l.length; i++) { const c = l[i]; if (c.seen === s) continue; c.seen = s; if (o.sight && (c.soft || c.mat === W.L.GLASS) || o.skip && c.tag === o.skip) continue; const t = slab(c, ox, oy, oz, dx, dy, dz, best); if (t >= 0 && t < best) { best = t; got = c; gf = slab.f; out = slab.out; } } if (na < nb) { from = na; na += ta; a += sa; } else { from = nb; nb += tb; b += sb; } }
    const g = o.land === false ? -1 : land(ox, oy, oz, dx, dy, dz, best); if (g >= 0) { best = g; got = "land"; } if (!got) return null;
    hit.t = best; hit.x = ox + dx * best; hit.y = oy + dy * best; hit.z = oz + dz * best; hit.solid = got === "land" ? null : got; hit.out = got === "land" ? Infinity : out;
    if (got === "land") { const e = .8, h = W.height; hit.nx = h(hit.x - e, hit.z) - h(hit.x + e, hit.z); hit.nz = h(hit.x, hit.z - e) - h(hit.x, hit.z + e); hit.ny = 2 * e; const l_ = hypot(hit.nx, hit.ny, hit.nz); hit.nx /= l_; hit.ny /= l_; hit.nz /= l_; hit.mat = W.groundKind(hit.x, hit.z); } else { face(got, gf, hit); hit.mat = got.mat; } return hit;
  }
  function land(ox, oy, oz, dx, dy, dz, far) { let t = 0, was = 0, gap = oy - W.height(ox, oz); if (gap < 0) return -1; while (t < far) { was = t; t += max(.5, min(24, gap * (dy < 0 ? .7 : 1.4))); if (t > far) t = far; gap = oy + dy * t - W.height(ox + dx * t, oz + dz * t); if (gap < 0) { let a = was, b = t; for (let i = 0; i < 9; i++) { const m = (a + b) / 2; oy + dy * m - W.height(ox + dx * m, oz + dz * m) < 0 ? b = m : a = m; } return a; } if (t >= far || oy + dy * t > 260) return -1; } return -1; }
  // Is anything in the way between two points?
  function clear(ax, ay, az, bx, by, bz, skip) { let dx = bx - ax, dy = by - ay, dz = bz - az; const d = hypot(dx, dy, dz); if (d < .01) return true; dx /= d; dy /= d; dz /= d; return !ray(ax, ay, az, dx, dy, dz, d - .02, { sight: true, skip }); }
  return { add, remove, move, near, floorAt, walk, ray, clear, topAt, all, grid };
})();
