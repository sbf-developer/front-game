// Tank and jeep drive from their pools to every flag of every town and stop there; the chase camera must stay out of walls.
// T=nord,port to test only some
module.exports = async p => {
  const ids = process.env.T ? process.env.T.split(",") : await p.evaluate(() => Object.keys(W.towns)); let bad = 0;
  for (const id of ids) {
    const r = await p.evaluate(id => {
      const X = W.vehicles, t = W.raise(id)[0], S = W.solid, nav = W.nav, note = []; nav.build(t.x, t.z, 142); while (X.list.length) X.remove(X.list[0]); const me = W.me, out = {}, eye = {};
      const a0 = performance.now(); nav.spread(); out.spread = (performance.now() - a0).toFixed(0) + " ms"; const open = (x, z, y, r) => { for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, q = r * (i % 2 ? 1 : .55), c = nav.at(x + Math.cos(a) * q, y, z + Math.sin(a) * q, 0); if (c < 0 || nav.wide(c) < 6 || Math.abs(nav.y(c) - y) > .5) return false; } return true; };
      const goals = t.flags.concat(t.flags[0]); for (const kind of ["tank", "jeep"]) for (const side of [0, 1]) {
        let at = null; const l = t.spawns.filter(s => s.side === side); for (let i = 0; i < 900 && !at; i++) { const s = l[i * 7 % l.length], x = s.x + W.hash(i, 1) * 44 - 22, z = s.z + W.hash(i, 2) * 44 - 22, y = S.floorAt(x, z, W.height(x, z) + 1.5); if (open(x, z, y, 4)) at = [x, z, s.yaw]; } if (!at) { out[kind + side] = "no pool here"; continue; }
        const v = X.spawn(kind, "nord", at[0], at[1], at[2]); X.enter(v, me, 0); me.yaw = v.yaw; me.pitch = -.1; let line = [], inside = 0, looks = 0, short = 0;
        goals.forEach((f, n) => { let T = 0, back = 0, there = false, was = 0; for (; T < 110 && !there; T += 1 / 60) { v.auto && v.auto.gx === 1e9; there = X.drive(v, f.x, f.z, { near: 13, speed: .5 }); if (v.control.gas < 0 && was >= 0) back++; was = v.control.gas; quiet(1, 16.67); v.view(0, eye, .0167, true); if (Math.round(T * 60) % 5 === 0) { looks++; if (v.eye.d < 4) short++; S.near(eye.x, eye.z, .1, c => { if (c.tag === v || c.ghost) return; const dx = eye.x - c.x, dz = eye.z - c.z, a = Math.abs(dx * c.c - dz * c.s), b = dx * c.s + dz * c.c; if (a < c.hx + .08 && Math.abs(b) < c.hz + .08 && eye.y > c.y - c.hy - .08 && eye.y < S.topAt(c, b) + .08) inside++; }); } }
          for (let i = 0; i < 100; i++) { X.drive(v, f.x, f.z, { near: 13, speed: .5 }); quiet(1, 16.67); } const sp = Math.hypot(v.vx, v.vz), d = Math.hypot(v.px - f.x, v.pz - f.z); line.push(there ? T.toFixed(0) + (back ? "/" + back : "") : "never(" + d.toFixed(0) + ")"); if (!there) note.push(`${kind}${side} flag ${n} stuck at ${(v.px - t.x).toFixed(0)},${(v.pz - t.z).toFixed(0)} goal ${(f.x - t.x).toFixed(0)},${(f.z - t.z).toFixed(0)}`); else if (sp > .3) note.push(`${kind}${side} rolls on ${sp.toFixed(1)}`); });
        if (inside) note.push(kind + side + " camera in a wall " + inside + "/" + looks); out[kind + side] = line.join(" ") + ` s, hp ${Math.round(100 * v.hp / v.k.hp)}%, close camera ${Math.round(100 * short / looks)}%`; X.leave(me); X.remove(v);
      } return { out, note };
    }, id); bad += r.note.length; console.log((r.note.length ? "FAIL " : "PASS ") + id); for (const k in r.out) console.log("  " + k + ": " + r.out[k]); if (r.note.length) console.log("  ! " + r.note.join("\n  ! "));
  } if (bad) process.exitCode = 1; console.log(bad ? "FAIL streets " + bad : "PASS streets");
};
