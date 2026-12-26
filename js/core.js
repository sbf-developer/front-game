// Front. One namespace, W, holds every system. Files load in the order of index.html.
const T = THREE, W = window.W = {};
Object.assign(W, (() => {
  const { PI, sin, cos, abs, min, max, floor, hypot, sqrt, exp } = Math, tau = PI * 2;
  const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, mix = (a, b, k) => a + (b - a) * k, smooth = v => (v = clamp(v), v * v * (3 - 2 * v)), step = (a, b, v) => smooth((v - a) / (b - a));
  const ease = (dt, rate) => 1 - exp(-dt * rate), wrap = a => { a = (a + PI) % tau; return a < 0 ? a + PI : a - PI; };
  const hash = (a, b = 0, c = 0) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 2147483647 ^ 0x5bd1e995) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  const random = seed => { let s = seed * 2654435761 >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };
  const noise = (x, z) => { const a = floor(x), b = floor(z), u = x - a, v = z - b, p = u * u * (3 - 2 * u), q = v * v * (3 - 2 * v); return mix(mix(hash(a, b), hash(a + 1, b), p), mix(hash(a, b + 1), hash(a + 1, b + 1), p), q); };
  const fbm = (x, z, o = 4) => { let s = 0, k = .5, n = 0; for (let i = 0; i < o; i++) { s += k * noise(x, z); n += k; k *= .5; x = x * 2.03 + 17.1; z = z * 2.03 - 9.7; } return s / n; };
  // Events
  const heard = {}, on = (n, f) => (heard[n] ??= []).push(f), emit = (n, ...a) => { for (const f of heard[n] || []) f(...a); };
  // Settings survive a restart
  const prefs = { sense: 1, fov: 78, volume: .8, quality: 1, invert: false, shift: "walk", spots: true, full: true, name: "Player" }; try { Object.assign(prefs, JSON.parse(localStorage.getItem("front") || "{}")); } catch { }
  const save = () => { try { localStorage.setItem("front", JSON.stringify(prefs)); } catch { } };
  // Systems register a frame function with a place in the order.
  const steps = [], frame = (order, name, f) => { steps.push({ order, name, f, ms: 0 }); steps.sort((a, b) => a.order - b.order); };
  const S = { t: 0, dt: 0, tick: 0, mode: "menu", paused: false, slow: 1 };
  let last = 0; const failed = new Set();
  function beat(now, real = true) {
    const raw = Math.min(.05, Math.max(.001, (now - last) / 1000)); W.raw = (now - last) / 1000; last = now; S.dt = S.paused ? 0 : raw * S.slow; S.t += S.dt; S.tick++;
    for (const s of steps) { const a = performance.now(); try { s.f(S.dt, S.t, raw); } catch (e) { if (!failed.has(s.name)) { failed.add(s.name); console.error("[" + s.name + "]", e); } } s.ms = mix(s.ms, performance.now() - a, .05); }
  }
  const run = () => { last = performance.now(); const loop = now => { requestAnimationFrame(loop); beat(now); }; requestAnimationFrame(loop); };
  // Work that prepares the world, in order, with a progress line for the title screen.
  const jobs = [], prepare = (label, f) => jobs.push({ label, f });
  async function ready(tell = () => { }) { for (let i = 0; i < jobs.length; i++) { tell(jobs[i].label, i / jobs.length); await new Promise(r => setTimeout(r)); const a = performance.now(); await jobs[i].f(); jobs[i].ms = performance.now() - a; } tell("Ready", 1); }
  return { PI, tau, sin, cos, abs, min, max, floor, hypot, sqrt, exp, clamp, mix, smooth, step, ease, wrap, hash, random, noise, fbm, on, emit, prefs, save, frame, beat, run, steps, jobs, prepare, ready, S, failed, V: (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z) };
})());
