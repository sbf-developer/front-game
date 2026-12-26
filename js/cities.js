// The places people fight over. Each one is built when it is first needed: W.raise(["nord", "port"]).
// Local metres: +x east, +z south, 0,0 the middle of the pad. Lanes run north to south; side 0
// starts in the south and side 1 in the north.
Object.assign(W, (() => {
  const { L, PI, min, max, abs, floor, hypot, hash, mix, sin, cos } = W, towns = {}, UP = .1;
  class Town {
    constructor(id, at) { this.id = id; this.name = at.name; this.x = at.at[0]; this.z = at.at[1]; this.y = at.y ?? W.height(this.x, this.z); this.size = at.size; this.flags = []; this.spawns = []; this.lookout = []; this.cover = []; this.trees = []; this.up = false; }
    get b() { return this._b ??= new W.Build(this.x, this.z, 0, this.y + UP); }
    at(x, z, yaw = 0, y = 0) { return new W.Build(this.x + x, this.z + z, yaw, this.y + UP + y); }
    house(x, z, w, d, o = {}) { const b = this.at(x, z, o.yaw || 0, o.y || 0); b.house({ w, d, ...o }); return b; }
    shell(x, z, w, d, o = {}) { const b = this.at(x, z, o.yaw || 0); b.block_({ w, d, ...o }); return b; }
    // Ground cover, first in the list on top: [x0, z0, x1, z1, layer, colour, rise, shade]
    paint(list) {
      const b = this.b, cut = (R, [a, q, c, d]) => R.flatMap(r => { const [x0, z0, x1, z1] = r; if (a >= x1 || c <= x0 || q >= z1 || d <= z0) return [r]; return [[x0, z0, x1, max(z0, q)], [x0, min(z1, d), x1, z1], [x0, max(z0, q), max(x0, a), min(z1, d)], [min(x1, c), max(z0, q), x1, min(z1, d)]].filter(k => k[2] - k[0] > .01 && k[3] - k[1] > .01); });
      list.forEach((p, i) => { const [x0, z0, x1, z1, slot, col, y = 0, k = .96] = p; let R = [[x0, z0, x1, z1]]; for (let j = 0; j < i; j++) R = cut(R, list[j]); for (const [a, q, c, d] of R) { const nx = max(1, Math.ceil((c - a) / 40)), nz = max(1, Math.ceil((d - q) / 40)); for (let u = 0; u < nx; u++) for (let v = 0; v < nz; v++) { const A = mix(a, c, u / nx), C = mix(a, c, (u + 1) / nx), Q = mix(q, d, v / nz), D = mix(q, d, (v + 1) / nz); b.face([[A, y, D], [C, y, D], [C, y, Q], [A, y, Q]], slot, col, { shade: k }); } }
        b.solid((x0 + x1) / 2, y - 1, (z0 + z1) / 2, x1 - x0, 1, z1 - z0, slot); const e = [[x0, z1, x1, z1], [x1, z1, x1, z0], [x1, z0, x0, z0], [x0, z0, x0, z1]]; if (y || i === list.length - 1) for (const [a, q, c, d] of e) b.face([[a, y - (y ? y + .02 : .5), q], [c, y - (y ? y + .02 : .5), d], [c, y, d], [a, y, q]], y ? L.CONCRETE : slot, y ? 0xa8a49a : col, { shade: .8 }); });
    }
    stripes(x, z0, z1, along = 0) { for (let z = z0; z < z1; z += 5) { const q = along ? [[z, .012, x + .08], [z + 2.2, .012, x + .08], [z + 2.2, .012, x - .08], [z, .012, x - .08]] : [[x - .08, .012, z + 2.2], [x + .08, .012, z + 2.2], [x + .08, .012, z], [x - .08, .012, z]]; this.b.face(q, L.PAINT, 0xd8d4c4, { d: 1 }); } }
    flag(name, x, z, y = 0) { this.flags.push({ id: "ABC"[this.flags.length], name, x: this.x + x, y: this.y + UP + y, z: this.z + z, r: 9 }); }
    spawn(side, list) { for (const [x, z, yaw = side ? PI : 0] of list) this.spawns.push({ x: this.x + x, y: this.y + UP, z: this.z + z, yaw, side }); }
    row(side, z, x0, x1, n) { this.spawn(side, Array.from({ length: n }, (_, i) => [mix(x0, x1, (i + .5) / n), z + (i % 2) * (side ? 3 : -3)])); }
    look(b, x, y, z, yaw) { this.lookout.push({ x: b.wx(x, z), y: b.y + y, z: b.wz(x, z), yaw: yaw + b.yaw }); }
    // Many small things: "kind x z yaw(degrees) ...rest"
    set(text) { for (const l of text.trim().split(/\s*[\n;]\s*/)) { const [k, x, z, a = 0, ...r] = l.split(/\s+/); this.b[k](+x, 0, +z, a * PI / 180, ...r.map(v => /^[-0-9.x]/.test(v) ? Number(v) : v)); } }
    grove(list) { for (const [x, z, s = 1] of list) this.trees.push({ x: this.x + x, z: this.z + z, y: this.y + UP, s }); }
    raise() { if (this.up) return this; this.up = true; const a = performance.now(); plans[this.id](this); W.batch.finish(); for (const f of this.flags) f.town = this.id; this.ms = performance.now() - a; W.emit("raised", this); return this; }
  }
  const plans = {}, place = (id, f) => plans[id] = f;
  const raise = ids => [].concat(ids).map(k => towns[k].raise());
  W.prepare("Drawing up the towns", () => { for (const [k, v] of [...Object.entries(W.nations), ...Object.entries(W.sites)]) if (plans[k]) { const t = towns[k] = new Town(k, v); t.y = W.height(t.x, t.z); } });
  return { towns, raise, place };
})());
