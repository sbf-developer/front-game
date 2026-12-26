// Every spawn, flag, lookout and room can be walked to, doors and stairs included, and nothing costs too much.
// node ws.cjs <folder> tests/cities.js <out>   (T=nord,port to test only some)
module.exports = async (p) => {
  const ids = process.env.T ? process.env.T.split(",") : await p.evaluate(() => Object.keys(W.towns)); let bad = 0;
  for (const id of ids) {
    const r = await p.evaluate(id => {
      for (const k of W.batch.group.children) k.userData.old = true; const t = W.raise(id)[0], S = W.solid, G = .6, R = Math.max(...t.size) + 30, seen = new Map(), key = (i, j, y) => (i + 500) * 1e6 + (j + 500) * 1e2 + Math.round((y - t.y + 12) * 2), b = { x: 0, y: 0, z: 0, r: .32, h: 1.8, vy: 0, ground: true };
      const q = [], push = (x, z, y) => { const i = Math.round((x - t.x) / G), j = Math.round((z - t.z) / G); for (let d = -1; d < 2; d++) if (seen.has(key(i, j, y) + d)) return; seen.set(key(i, j, y), y); q.push([i, j, y]); };
      const s0 = t.spawns[0]; push(s0.x, s0.z, S.floorAt(s0.x, s0.z, s0.y + .5)); const a = performance.now();
      for (let n = 0; n < q.length; n++) { const [i, j, y] = q[n]; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = t.x + (i + u) * G, Z = t.z + (j + v) * G; if (Math.abs(i + u) * G > t.size[0] + 25 || Math.abs(j + v) * G > t.size[1] + 25) continue; b.x = t.x + i * G; b.z = t.z + j * G; b.y = y; b.vy = 0; b.ground = true; b.air = false; for (let k = 0; k < 3; k++) S.walk(b, u * G / 3, v * G / 3, .016); if (Math.abs(b.x - X) > .3 || Math.abs(b.z - Z) > .3 || !b.ground) continue; push(X, Z, b.y); } }
      const got = (x, y, z, r = 1.5) => { const I = Math.round((x - t.x) / G), J = Math.round((z - t.z) / G), k = Math.ceil(r / G); for (let i = -k; i <= k; i++) for (let j = -k; j <= k; j++) for (let d = -2; d < 3; d++) if (seen.has(key(I + i, J + j, y) + d)) return true; return false; };
      const miss = []; t.spawns.forEach((s, i) => got(s.x, s.y, s.z, .7) || miss.push("spawn " + s.side + ":" + i + " " + [s.x - t.x, s.z - t.z].map(v => v.toFixed(0)))); t.flags.forEach(f => got(f.x, f.y, f.z) || miss.push("flag " + f.name)); t.lookout.forEach((l, i) => got(l.x, l.y - .1, l.z) || miss.push("lookout " + i + " " + [l.x - t.x, l.y - t.y, l.z - t.z].map(v => v.toFixed(1))));
      let rooms = 0; for (const h of t.houses) for (let f = 0; f < h.n; f++) for (const e of [-1, 1]) { rooms++; if (![-.3, 0, .3].some(k => got(h.b.wx(e * h.w * .3, k * h.d), h.b.y + .15 + f * h.h, h.b.wz(e * h.w * .3, k * h.d), 1.2))) miss.push("room " + [h.b.x - t.x, h.b.z - t.z].map(v => v.toFixed(0)) + " floor " + f + (e > 0 ? " east" : " west")); }
      return { id, miss, rooms, cells: seen.size, ms: performance.now() - a | 0, build: t.ms | 0, spawns: [0, 1].map(s => t.spawns.filter(q => q.side === s).length), flags: t.flags.length, look: t.lookout.length };
    }, id); bad += r.miss.length; console.log(r.miss.length ? "FAIL" : "PASS", JSON.stringify(r));
    // Cost, turning on the spot at each flag
    console.log("  worst", await p.evaluate(id => { const t = W.towns[id], f = new THREE.Frustum(), m = new THREE.Matrix4(); let tr = 0, dr = 0; for (const q of [...t.flags, ...t.spawns.filter((_, i) => i % 7 === 3)]) for (let a = 0; a < 8; a++) { W.cam.position.set(q.x, q.y + 1.7, q.z); W.cam.rotation.set(0, a * Math.PI / 4, 0); W.cam.updateMatrixWorld(); quiet(7); W.cam.updateMatrixWorld(); f.setFromProjectionMatrix(m.multiplyMatrices(W.cam.projectionMatrix, W.cam.matrixWorldInverse)); let n = 0, d = 0; for (const k of W.batch.group.children) if (!k.userData.old && k.visible && f.intersectsObject(k)) { d++; n += k.geometry.index.count / 3; } tr = Math.max(tr, n); dr = Math.max(dr, d); } return tr + " triangles, " + dr + " draws"; }, id));
  }
  // A shot pane disappears with its solid.
  console.log(await p.evaluate(() => { const c = [...W.solid.all].find(c => c.pane), n = W.solid.all.size; W.smash(c); return W.solid.all.size === n - 1 && c.pane.bin.mesh.geometry.attributes.position.getY(c.pane.at) < -400; }) ? "PASS glass" : "FAIL glass"); console.log(bad ? "FAIL cities " + bad : "PASS cities");
};
