// Soldiers. Every one of them, at every distance and with whatever he carries, is drawn by a single
// call: vertices live in a texture, an index holds "soldier number << 20 | vertex", and bones and
// colours lie in a second texture with one row per soldier. The bodies are built by tools/troops.
//
// u = W.troops.make({nation, kit, seed}); others write, each frame:
//   x,y,z (feet; in "seat" the seat surface), yaw, pitch, vx,vz, stance 0|1|2, gun, aiming, act, actAt, fired, hitAt,hitX,hitZ, dead, show
W.troops = (() => {
  const { PI, tau, sin, cos, abs, min, max, floor, hypot, sqrt, exp, clamp, mix, smooth, ease, hash, wrap, V } = W;
  const pack = troopsPack, NB = 25, GUN = 24, ROWS = 64, WIDE = 96, PAL = 75, CAP = 192, list = [], slots = Array(ROWS).fill(null);
  const B = Object.fromEntries(pack.bones.map((n, i) => [n, i])), parent = pack.parents, rest = Float32Array.from(pack.rest), off = new Float32Array(72); for (let i = 0; i < 24; i++) for (let k = 0; k < 3; k++) off[i * 3 + k] = rest[i * 3 + k] - (parent[i] < 0 ? 0 : rest[parent[i] * 3 + k]);
  const rigs = new Float32Array(WIDE * ROWS * 4), words = new Uint32Array(1024 * CAP * 8), parts = {}, clips = {}; let used = 0, raw = null;
  // ---- Colours: camouflage a b c d, vest, pouches, boots, gloves, helmet, patch, scarf, black, pack, accent ----
  const dress = {
    nord: [0x68744f, 0x8b8a63, 0x47412f, 0x2c3226, 0x5d634a, 0x535a42, 0x3b342a, 0x33352f, 0x596049, 0, 0x4d5440, 0x1d1f1f, 0x4c5340, 0x59623f],
    jade: [0x64786f, 0x8f9d8c, 0x40514c, 0x26312f, 0x46544f, 0x3f4c47, 0x23262a, 0x26292b, 0x566862, 0, 0x33403c, 0x1a1c1e, 0x3b4844, 0x4e6054],
    sahra: [0xb79c70, 0xd0bd94, 0x94764d, 0x6d5638, 0x9d855c, 0x8f774f, 0x8a6b45, 0x77603f, 0xb39c70, 0, 0xc6b58e, 0x2a2622, 0x98815a, 0x84714c],
    savan: [0x7d7746, 0xa59358, 0x5b4b2c, 0x353320, 0x5c5936, 0x4f4d30, 0x54402a, 0x3c3829, 0x6c683e, 0, 0x9a5a2c, 0x1f1e1a, 0x565333, 0x6c6239],
    selva: [0x4a6636, 0x748048, 0x3a4326, 0x1e2a1a, 0x3f4a2d, 0x384329, 0x2c2a22, 0x2a2e24, 0x46582f, 0, 0x2f5a40, 0x181b17, 0x37432a, 0x48552d]
  };
  const c_ = new T.Color(), code = c => { c_.set(c); return [sqrt(c_.r), sqrt(c_.g), sqrt(c_.b)]; };
  // ---- Unpacking ----
  const half = v => { const f = Math.fround(v), a = abs(f), s = f < 0 ? 0x8000 : 0; if (a < 6.2e-5) return s; const e = floor(Math.log2(a)), m = Math.round((a / 2 ** e - 1) * 1024); return s | (e + 15 + (m >> 10)) << 10 | m & 1023; };
  function octa(x, y, z) { const l = abs(x) + abs(y) + abs(z) || 1; let a = x / l, b = z / l; if (y < 0) { const p = (1 - abs(b)) * (a >= 0 ? 1 : -1), q = (1 - abs(a)) * (b >= 0 ? 1 : -1); a = p; b = q; } return Math.round(a * 127) & 255 | (Math.round(b * 127) & 255) << 8; }
  const s16 = v => Math.round(clamp(v / 2.2, -1, 1) * 32767) & 65535, u8 = v => Math.round(clamp(v) * 255);
  // A model from the kit joins the same store, tied to the hand.
  function store(kit) { const n = kit.p.length / 3, base = used, W_ = words; if (used + n > 1024 * CAP) throw Error("troops: no room for another model"); for (let i = 0; i < n; i++) { const o = (used + i) * 8, p = i * 3, a = i * 4; W_[o] = s16(kit.p[p]) | s16(kit.p[p + 1]) << 16; W_[o + 1] = s16(kit.p[p + 2]) | octa(kit.n[p], kit.n[p + 1], kit.n[p + 2]) << 16; W_[o + 2] = half(kit.u[i * 2] % 40) | half(kit.u[i * 2 + 1] % 40) << 16; W_[o + 3] = u8(sqrt(kit.c[a])) | u8(sqrt(kit.c[a + 1])) << 8 | u8(sqrt(kit.c[a + 2])) << 16 | u8(kit.c[a + 3]) << 24; W_[o + 4] = GUN; W_[o + 5] = 255; W_[o + 6] = kit.a[a] | 15 << 8 | u8(kit.a[a + 1]) << 16 | u8(kit.a[a + 2]) << 24; W_[o + 7] = 0; } used += n; return { base, ix: Uint32Array.from(kit.i) }; }
  const arms = {}; // gun id -> { lods, hold }
  function plain() { const k = new W.Kit(), L = W.L, d = 0x23262a; k.box(0, .045, -.06, .042, .065, .30, L.METAL, d, { metal: .3 }).box(0, .05, -.34, .036, .045, .28, L.METAL, 0x2b2f2c, { metal: .1 }).box(0, .055, -.56, .016, .016, .18, L.METAL, d).box(0, .03, .19, .036, .09, .22, L.METAL, 0x2b2f2c, { metal: .1 }).box(0, -.05, .005, .030, .10, .045, L.METAL, d, { metal: .1 }).box(0, -.06, -.12, .026, .15, .06, L.METAL, d, { metal: .2 }).box(0, .10, -.04, .02, .035, .06, L.METAL, d, { metal: .2 }); return k; }
  function arm(id) {
    if (id in arms) return arms[id]; const g = W.guns?.[id], lods = []; let last = null; for (let l = 0; l < 3; l++) { let k = null; try { k = l === 1 ? lods[0] : g?.model?.(l || 1) || (g ? null : plain()); } catch (e) { console.warn("troops: " + id, e); } if (k?.p) last = store(k); else if (k) last = k; lods.push(last || (last = store(plain()))); }
    // Where hands, shoulder and muzzle go; taken from the gun when it says so, else from its shape (barrel along -z, grip at 0,0,0).
    let zmin = 9, zmax = -9; const o0 = lods[0].base; const m = g?.model ? null : 1; { const f = v => (v << 16 >> 16) / 32767 * 2.2; const top = lods[1].base > o0 ? lods[1].base : used; for (let i = o0; i < top; i++) { const z = f(words[i * 8 + 1] & 65535); zmin = min(zmin, z); zmax = max(zmax, z); } }
    const kind = String(g?.kind || "rifle"), small = /pistol|knife|grenade/.test(kind), tube = kind === "rocket", at3 = v => v && (v.isVector3 ? [v.x, v.y, v.z] : v), R = at3(g?.right?.p) || [0, -.045, .01], Lh = at3(g?.left?.p) || (small ? [.012, -.055, -.005] : [0, .02, max(zmin * .62, -.40)]);
    texStore.needsUpdate = true; return arms[id] = { id, lods, small, tube, R, L: Lh, zmin, one: /knife|grenade/.test(kind), bore: g?.boreY ?? .055, butt: small ? .05 : min(.36, max(.12, zmax)), muzzle: at3(g?.muzzle) || [0, .055, zmin], reload: g?.shells ? 2.4 : g?.reload || 2.4 };
  }
  // ---- Material: W.solidMat's shader with its vertices fetched instead of fed ----
  const texStore = new T.DataTexture(words, 2048, CAP, T.RGBAIntegerFormat, T.UnsignedIntType); texStore.internalFormat = "RGBA32UI"; texStore.minFilter = texStore.magFilter = T.NearestFilter;
  const texRigs = new T.DataTexture(rigs, WIDE, ROWS, T.RGBAFormat, T.FloatType); texRigs.minFilter = texRigs.magFilter = T.NearestFilter;
  const faces = new T.Texture(); faces.flipY = false; faces.colorSpace = T.SRGBColorSpace; faces.anisotropy = 2;
  const own = { verts: { value: texStore }, rigs: { value: texRigs }, faces: { value: faces } };
  const fetch_ = `uniform highp usampler2D verts;uniform highp sampler2D rigs;
    float s16_(uint v){return float(int(v<<16u)>>16)/32767.*2.2;}float s8_(uint v){return float(int(v<<24u)>>24)/127.;}
    uvec4 tA,tB;int row_;vec3 skinP,skinN;
    void pull(){uint id=uint(gl_VertexID);row_=int(id>>20u);int v=int(id&0xFFFFFu);ivec2 at=ivec2((v&1023)*2,v>>10);tA=texelFetch(verts,at,0);tB=texelFetch(verts,at+ivec2(1,0),0);
      vec4 p=vec4(s16_(tA.x),s16_(tA.x>>16u),s16_(tA.y),1.);vec4 a=vec4(0.),b=a,c=a;for(int i=0;i<4;i++){uint w=(tB.y>>uint(8*i))&255u;if(w==0u)break;int k=int((tB.x>>uint(8*i))&255u)*3;float f=float(w)/255.;a+=f*texelFetch(rigs,ivec2(k,row_),0);b+=f*texelFetch(rigs,ivec2(k+1,row_),0);c+=f*texelFetch(rigs,ivec2(k+2,row_),0);}
      skinP=vec3(dot(a,p),dot(b,p),dot(c,p));vec2 e=vec2(s8_(tA.y>>16u),s8_(tA.y>>24u));vec3 n=vec3(e.x,1.-abs(e.x)-abs(e.y),e.y);if(n.y<0.)n.xz=(1.-abs(n.zx))*vec2(n.x<0.?-1.:1.,n.z<0.?-1.:1.);skinN=normalize(vec3(dot(a.xyz,n),dot(b.xyz,n),dot(c.xyz,n)));}\n`;
  const mat = W.surface({ key: "troops", side: T.FrontSide, uniforms: own }), base_ = mat.onBeforeCompile;
  mat.onBeforeCompile = s => { base_(s);
    s.vertexShader = fetch_ + "flat out highp uvec4 vCam;uint rgb8(vec3 c){uvec3 q=uvec3(c*255.+.5);return q.x|q.y<<8u|q.z<<16u;}\n" + s.vertexShader.replace("#include <beginnormal_vertex>", "pull();vec3 objectNormal=skinN;")
      .replace("#include <begin_vertex>", "vec3 transformed=skinP;").replace("vDye=dye;vAux=vec4(aux.x,aux.yzw/255.);vMap=uv;", `uint sl=tB.z&255u,pl=(tB.z>>8u)&255u;vDye=vec4(float(tA.w&255u),float((tA.w>>8u)&255u),float((tA.w>>16u)&255u),float(tA.w>>24u))/255.;if(pl<15u)vDye.rgb*=texelFetch(rigs,ivec2(${PAL}+int(pl),row_),0).rgb;
        vAux=vec4(float(sl),float((tB.z>>16u)&255u)/255.,float(tB.z>>24u)/255.,0.);vMap=unpackHalf2x16(tA.z);vCam=uvec4(0u);if(sl==28u)vCam=uvec4(rgb8(texelFetch(rigs,ivec2(${PAL},row_),0).rgb),rgb8(texelFetch(rigs,ivec2(${PAL + 1},row_),0).rgb),rgb8(texelFetch(rigs,ivec2(${PAL + 2},row_),0).rgb),rgb8(texelFetch(rigs,ivec2(${PAL + 3},row_),0).rgb));`);
    s.fragmentShader = "flat in highp uvec4 vCam;uniform sampler2D faces;vec3 rgb8(uint c){vec3 q=vec3(float(c&255u),float((c>>8u)&255u),float((c>>16u)&255u))/255.;return q*q;}\n" + s.fragmentShader
      .replace("diffuseColor.rgb=max(body,vec3(0.));", `if(slot==28.){float t=tap.z,f=max(fwidth(t)*.7,.02);body=mix(rgb8(vCam.w),rgb8(vCam.z),smoothstep(.25-f,.25+f,t));body=mix(body,rgb8(vCam.x),smoothstep(.5-f,.5+f,t));body=mix(body,rgb8(vCam.y),smoothstep(.74-f,.74+f,t));tap.z=.55;tap.xy=mix(vec2(.5),tap.xy,.35);}
        else if(slot==8.){body=vDye.rgb*vDye.rgb*(1.+.5*(tap.z-.6)*crisp);tap.xy=mix(vec2(.5),tap.xy,.45);tap.z=.5;}
        else if(slot>39.5){float who=slot-(slot>59.5?60.:40.);body=texture2D(faces,(clamp(vMap,.004,.996)+vec2(mod(who,5.),floor(who/5.+.01)))/vec2(5.,2.)).rgb;tap=vec3(.5,.5,slot>59.5?1.5:.9);}
        diffuseColor.rgb=max(body,vec3(0.));`); };
  const deep = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); deep.onBeforeCompile = s => { Object.assign(s.uniforms, own); s.vertexShader = fetch_ + s.vertexShader.replace("#include <begin_vertex>", "pull();vec3 transformed=skinP;"); };
  const order = new Uint32Array(520000), geo = new T.BufferGeometry(); geo.setIndex(new T.BufferAttribute(order, 1)); geo.index.setUsage(T.DynamicDrawUsage); geo.boundingSphere = new T.Sphere(V(), 1e6); geo.setDrawRange(0, 0);
  const mesh = new T.Mesh(geo, mat); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; mesh.customDepthMaterial = deep; mesh.matrixAutoUpdate = false; mesh.raycast = () => { }; let lit = 0, shadeN = 0; const SHADE = 420000;
  mesh.onBeforeShadow = () => geo.setDrawRange(SHADE, shadeN); mesh.onAfterShadow = () => geo.setDrawRange(0, lit); W.scene.add(mesh);
  W.prepare("Dressing the soldiers", async () => {
    const b = atob(pack.data), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); raw = await new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer(); pack.data = "";
    words.set(new Uint32Array(raw, pack.verts[0], pack.verts[1])); used = pack.verts[1] / 8; for (const k in pack.parts) parts[k] = pack.parts[k].map(([base, o, n]) => ({ base, ix: Uint32Array.from(new Uint16Array(raw, o, n)) }));
    for (const k in pack.clips) { const c = pack.clips[k], q = new Int16Array(raw, ...c.q), r = new Int16Array(raw, ...c.root), Q = new Float32Array(q.length), R = new Float32Array(r.length); for (let i = 0; i < q.length; i++) Q[i] = q[i] / 32767; for (let i = 0; i < r.length; i++) R[i] = r[i] / 1e4; clips[k] = { ...c, q: Q, root: R, lead: 0 }; }
    for (const k of ["walk", "jog", "run"]) { const c = clips[k]; let best = -9; for (let i = 0; i < c.n; i++) { sample(c, i / c.n, 1); legs(); const z = P[B.footL * 3 + 2] - P[0 + 2]; if (z > best) { best = z; c.lead = i / c.n; } } }
    const i = new Image(); i.src = pack.faces; await i.decode(); faces.image = i; faces.minFilter = T.LinearMipmapLinearFilter; faces.needsUpdate = true; texStore.needsUpdate = true; for (const id in W.guns || {}) arm(id); arm("stand-in");
  });
  // ---- Small arithmetic on flat arrays: G global turns, P joints, in the figure's own space (+z ahead, +x its left) ----
  const G = new Float32Array(NB * 4), P = new Float32Array(NB * 3), L_ = new Float32Array(NB * 4), hip = new Float32Array(3), q0 = new Float32Array(4), q1 = new Float32Array(4), q2 = new Float32Array(4), q3 = new Float32Array(4), a0 = new Float32Array(3), a1 = new Float32Array(3), a2 = new Float32Array(3), a3 = new Float32Array(3), a4 = new Float32Array(3), a5 = new Float32Array(3);
  const mul = (o, k, a, i, b, j) => { const x = a[i], y = a[i + 1], z = a[i + 2], w = a[i + 3], X = b[j], Y = b[j + 1], Z = b[j + 2], Q = b[j + 3]; o[k] = w * X + x * Q + y * Z - z * Y; o[k + 1] = w * Y - x * Z + y * Q + z * X; o[k + 2] = w * Z + x * Y - y * X + z * Q; o[k + 3] = w * Q - x * X - y * Y - z * Z; };
  const turn = (o, k, q, i, x, y, z) => { const a = q[i], b = q[i + 1], c = q[i + 2], w = q[i + 3], u = 2 * (b * z - c * y), v = 2 * (c * x - a * z), t = 2 * (a * y - b * x); o[k] = x + w * u + b * t - c * v; o[k + 1] = y + w * v + c * u - a * t; o[k + 2] = z + w * t + a * v - b * u; };
  const slerp = (o, k, a, i, b, j, t) => { let d = a[i] * b[j] + a[i + 1] * b[j + 1] + a[i + 2] * b[j + 2] + a[i + 3] * b[j + 3], s = 1; if (d < 0) s = -1; const u = 1 - t, v = t * s; let x = a[i] * u + b[j] * v, y = a[i + 1] * u + b[j + 1] * v, z = a[i + 2] * u + b[j + 2] * v, w = a[i + 3] * u + b[j + 3] * v; const l = 1 / (hypot(x, y, z, w) || 1); o[k] = x * l; o[k + 1] = y * l; o[k + 2] = z * l; o[k + 3] = w * l; };
  // yaw (left), pitch (up), roll, applied yaw first in the figure's axes; pitch up raises +z towards +y
  const ypr = (o, k, y, p, r = 0) => { const a = sin(y / 2), b = cos(y / 2), c = sin(-p / 2), d = cos(-p / 2), e = sin(r / 2), f = cos(r / 2), x = c * b, Y = a * d, z = -a * c, w = b * d; o[k] = x * f + Y * e; o[k + 1] = Y * f - x * e; o[k + 2] = z * f + w * e; o[k + 3] = w * f - z * e; };
  const basis = (o, k, xx, xy, xz, yx, yy, yz, zx, zy, zz) => { const t = xx + yy + zz; let x, y, z, w, s; if (t > 0) { s = .5 / sqrt(t + 1); w = .25 / s; x = (yz - zy) * s; y = (zx - xz) * s; z = (xy - yx) * s; } else if (xx > yy && xx > zz) { s = 2 * sqrt(1 + xx - yy - zz); w = (yz - zy) / s; x = .25 * s; y = (yx + xy) / s; z = (zx + xz) / s; } else if (yy > zz) { s = 2 * sqrt(1 + yy - xx - zz); w = (zx - xz) / s; x = (yx + xy) / s; y = .25 * s; z = (zy + yz) / s; } else { s = 2 * sqrt(1 + zz - xx - yy); w = (xy - yx) / s; x = (zx + xz) / s; y = (zy + yz) / s; z = .25 * s; } o[k] = x; o[k + 1] = y; o[k + 2] = z; o[k + 3] = w; };
  // Axes from a main direction and a hinge, as a turn.
  const frame = (o, k, x, y, z, nx, ny, nz) => { let l = 1 / (hypot(x, y, z) || 1); x *= l; y *= l; z *= l; const d = nx * x + ny * y + nz * z; nx -= x * d; ny -= y * d; nz -= z * d; l = 1 / (hypot(nx, ny, nz) || 1); nx *= l; ny *= l; nz *= l; basis(o, k, x, y, z, ny * z - nz * y, nz * x - nx * z, nx * y - ny * x, nx, ny, nz); };
  const inv = (q, k) => { q[k] = -q[k]; q[k + 1] = -q[k + 1]; q[k + 2] = -q[k + 2]; };
  const limb = (a, b, c, s) => { const A = [0, 1, 2].map(k => rest[b * 3 + k] - rest[a * 3 + k]), F = [0, 1, 2].map(k => rest[c * 3 + k] - rest[b * 3 + k]), n = [A[1] * s, -A[0] * s, 0], fa = new Float32Array(4), fb = new Float32Array(4); frame(fa, 0, ...A, ...n); frame(fb, 0, ...F, ...n); inv(fa, 0); inv(fb, 0); return { a, b, c, la: hypot(...A), lb: hypot(...F), fa, fb }; };
  const armOf = { L: limb(B.armL, B.foreL, B.handL, 1), R: limb(B.armR, B.foreR, B.handR, 1) }, legOf = { L: limb(B.thighL, B.shinL, B.footL, -1), R: limb(B.thighR, B.shinR, B.footR, -1) };
  const child = i => { const p = parent[i]; turn(a5, 0, G, p * 4, off[i * 3], off[i * 3 + 1], off[i * 3 + 2]); P[i * 3] = P[p * 3] + a5[0]; P[i * 3 + 1] = P[p * 3 + 1] + a5[1]; P[i * 3 + 2] = P[p * 3 + 2] + a5[2]; };
  const local = i => { child(i); mul(G, i * 4, G, parent[i] * 4, L_, i * 4); };
  // Two-bone reach to x,y,z; the pole says where knee or elbow points.
  function reach(m, x, y, z, px, py, pz) {
    const i = m.a * 3; let dx = x - P[i], dy = y - P[i + 1], dz = z - P[i + 2], d = hypot(dx, dy, dz) || .001; dx /= d; dy /= d; dz /= d; d = clamp(d, abs(m.la - m.lb) + .02, m.la + m.lb - .003); const k = px * dx + py * dy + pz * dz; px -= dx * k; py -= dy * k; pz -= dz * k; const l = 1 / (hypot(px, py, pz) || 1); px *= l; py *= l; pz *= l;
    const h = (m.la * m.la - m.lb * m.lb + d * d) / (2 * d), r = sqrt(max(0, m.la * m.la - h * h)), ex = dx * h + px * r, ey = dy * h + py * r, ez = dz * h + pz * r, fx = dx * d - ex, fy = dy * d - ey, fz = dz * d - ez; bones(m, ex, ey, ez, fx, fy, fz, ey * fz - ez * fy, ez * fx - ex * fz, ex * fy - ey * fx);
  }
  function bones(m, ex, ey, ez, fx, fy, fz, nx, ny, nz) { frame(q0, 0, ex, ey, ez, nx, ny, nz); mul(G, m.a * 4, q0, 0, m.fa, 0); child(m.b); frame(q0, 0, fx, fy, fz, nx, ny, nz); mul(G, m.b * 4, q0, 0, m.fb, 0); child(m.c); }
  function sample(c, phase, w) { // weighted into L_ and hip; first call has w 1
    const f = (phase % 1 + 1) % 1 * c.n, a = floor(f) % c.n, b = (a + 1) % c.n, u = f - floor(f), n = 22; if (w >= 1) { for (let j = 0; j < n; j++) slerp(L_, j * 4, c.q, (a * n + j) * 4, c.q, (b * n + j) * 4, u); for (let k = 0; k < 3; k++) hip[k] = mix(c.root[a * 3 + k], c.root[b * 3 + k], u); }
    else { for (let j = 0; j < n; j++) { slerp(q3, 0, c.q, (a * n + j) * 4, c.q, (b * n + j) * 4, u); slerp(L_, j * 4, L_, j * 4, q3, 0, w); } for (let k = 0; k < 3; k++) hip[k] = mix(hip[k], mix(c.root[a * 3 + k], c.root[b * 3 + k], u), w); }
  }
  function legs() { G.copyWithin(0, 0, 0); for (let k = 0; k < 4; k++) G[k] = L_[k]; P[0] = hip[0]; P[1] = rest[1] + hip[1]; P[2] = rest[2] + hip[2]; for (const i of legList) local(i); }
  const legList = [B.thighL, B.shinL, B.footL, B.toeL, B.thighR, B.shinR, B.footR, B.toeR], palm = {}; for (const s of ["L", "R"]) { const p = pack["palm" + s], q = new Float32Array(4), h = B["hand" + s] * 3; frame(q, 0, ...p.up, ...p.face); inv(q, 0); palm[s] = { q, at: [p.at[0] - rest[h], p.at[1] - rest[h + 1], p.at[2] - rest[h + 2]] }; }
  // Close a hand on a point: up runs along the handle to the index finger, face is where the palm presses.
  function grasp(s, x, y, z, ux, uy, uz, fx, fy, fz, px, py, pz) { const m = armOf[s], h = palm[s]; frame(q1, 0, ux, uy, uz, fx, fy, fz); mul(q2, 0, q1, 0, h.q, 0); turn(a4, 0, q2, 0, h.at[0], h.at[1], h.at[2]); reach(m, x - a4[0], y - a4[1], z - a4[2], px, py, pz); wrist(s, q2); }
  function wrist(s, q) { const h = B["hand" + s] * 4, f = B["fore" + s] * 4, t = B["twist" + s]; for (let k = 0; k < 4; k++) G[h + k] = q[k]; // roll is shared along the forearm
    q0[0] = -G[f]; q0[1] = -G[f + 1]; q0[2] = -G[f + 2]; q0[3] = G[f + 3]; mul(q3, 0, q0, 0, G, h); const i = B["hand" + s] * 3, l = armOf[s].lb, X = off[i] / l, Y = off[i + 1] / l, Z = off[i + 2] / l, d = q3[0] * X + q3[1] * Y + q3[2] * Z; let a = Math.atan2(d, q3[3]); if (a > PI / 2) a -= PI; if (a < -PI / 2) a += PI; a *= .55; q0[0] = X * sin(a); q0[1] = Y * sin(a); q0[2] = Z * sin(a); q0[3] = cos(a); mul(G, t * 4, G, f, q0, 0); child(t); }
  const gunQ = new Float32Array(4), gunP = new Float32Array(3), gq = new Float32Array(4), gp = new Float32Array(3); let gw = 0;
  // Mix one more way of holding the gun into the pose. Place is relative to the shoulders, pointing by yaw, pitch, roll.
  function hold(w, x, y, z, yaw, pitch, roll) { if (w <= .001) return; ypr(gq, 0, yaw, pitch, roll); gp[0] = x; gp[1] = y; gp[2] = z; if (gw === 0) { gunQ.set(gq); gunP.set(gp); gw = 1; } else { slerp(gunQ, 0, gunQ, 0, gq, 0, w); for (let k = 0; k < 3; k++) gunP[k] = mix(gunP[k], gp[k], w); } }
  const key = (t, K) => { let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], u = smooth((t - a[0]) / (b[0] - a[0])); return k => mix(a[k], b[k], u); };
  const RELOAD = [[0, 0, .02, -.38, 1], [.14, .02, -.10, -.14, 0], [.24, .02, -.22, -.10, 0], [.38, .14, -.42, .10, 0], [.52, .14, -.42, .10, 0], [.68, .02, -.20, -.10, 0], [.76, .02, -.09, -.13, 0], [.88, .06, .09, -.04, 0], [1, 0, .02, -.38, 1]];
  // ---- One living soldier ----
  function pose(u, s, dt, t, near) {
    const sp = hypot(u.vx, u.vz), sy = sin(u.yaw), cy = cos(u.yaw), ahead = -(u.vx * sy + u.vz * cy), left = -(u.vx * cy - u.vz * sy); s.sp = mix(s.sp, sp, ease(dt, 10)); const go = s.sp;
    s.crouch = mix(s.crouch, u.stance === 1 || u.act === "revive" ? 1 : 0, ease(dt, 8)); s.prone = mix(s.prone, u.stance === 2 ? 1 : 0, ease(dt, 5)); const seat = u.act === "seat", g = u.gun ? arm(u.gun) : null, act = u.act, at = t - (u.actAt || 0), sprint = clamp((go - 4.4) / 1.2) * (u.aiming ? 0 : 1);
    s.aim = mix(s.aim, u.aiming || t - (u.fired ?? -9) < .5 ? 1 : 0, ease(dt, 11)); s.run = mix(s.run, sprint, ease(dt, 8)); s.pitch = mix(s.pitch, u.pitch, ease(dt, 18));
    // Legs follow the way he goes, the chest the way he looks; walking back plays the step in reverse.
    if (sp > .15) { let a = Math.atan2(left, ahead), b = 1; if (abs(a) > 1.95) { a = wrap(a + PI); b = -1; } s.back = b; s.side += wrap(clamp(a, -1.25, 1.25) - s.side) * ease(dt, 9); } else s.side *= 1 - ease(dt, 6);
    const kr = clamp((go - 1.7) / 1.5), pace = mix(clips.walk.speed, clips.run.speed * (1 + .32 * clamp((go - 3.6) / 2.4)), kr), dur = mix(clips.walk.dur, clips.run.dur, kr); s.phase += dt * s.back * go / pace / dur; const moving = clamp(go / .9);
    sample(clips.idle, t / clips.idle.dur + s.seed, 1); if (moving > .02) { sample(clips.walk, s.phase + clips.walk.lead, moving >= .999 ? 1 : moving); if (kr > .01) sample(clips.run, s.phase + clips.run.lead, kr >= .999 ? 1 : kr); }
    const wide = 1 + .28 * clamp((go - 3.6) / 2.4), lean = moving * (.05 + .10 * kr) * s.back * (s.back < 0 ? .6 : 1), hy = s.side * .72; ypr(q0, 0, hy, -lean * .7); mul(q3, 0, q0, 0, L_, 0); for (let k = 0; k < 4; k++) L_[k] = q3[k]; legs();
    if (seat) sit(u, t, g); else if (s.prone > .995) lie(u, s, t, g, near); else {
      if (wide > 1.01 || s.crouch > .01 || s.prone > .01 || near) {
        // Where the feet want to be, then the hips lowered over them.
        const c = s.crouch, still = 1 - moving, fl = B.footL * 3, fr = B.footR * 3; for (let k = 0; k < 3; k++) { a2[k] = P[fl + k]; a3[k] = P[fr + k]; } const hx = P[0], hz = P[2], grow = wide * (1 - .22 * c);
        for (const f of [a2, a3]) { f[0] = hx + (f[0] - hx) * grow; f[2] = hz + (f[2] - hz) * grow; } if (wide > 1.01) { a2[1] += (wide - 1) * .10 * max(0, a2[1] - .16); a3[1] += (wide - 1) * .10 * max(0, a3[1] - .16); }
        const k_ = c * still; if (k_ > .001) { a2[0] = mix(a2[0], .13, k_); a2[1] = mix(a2[1], rest[B.footL * 3 + 1], k_); a2[2] = mix(a2[2], .25, k_); a3[0] = mix(a3[0], -.12, k_); a3[1] = mix(a3[1], .125, k_); a3[2] = mix(a3[2], -.40, k_); }
        if (c > .01) { a2[0] += .04 * c * moving; a3[0] -= .04 * c * moving; }
        P[1] = mix(P[1], mix(P[1] - .30, .50, still), c); P[2] -= .05 * c; if (c > .01) { ypr(q0, 0, 0, -c * mix(.34, .10, still)); mul(G, 0, q0, 0, G, 0); }
        if (near && s.land) { a2[1] += s.gl; a3[1] += s.gr; P[1] += min(s.gl, s.gr, 0) * .8; }
        const kx = sin(hy), kz = cos(hy); child(B.thighL); child(B.thighR); const tl = G.slice(B.footL * 4, B.footL * 4 + 4), tr = G.slice(B.footR * 4, B.footR * 4 + 4); reach(legOf.L, a2[0], a2[1], a2[2], kx + .16, 0, kz); reach(legOf.R, a3[0], a3[1], a3[2], kx - .16 - .1 * k_, 0, kz); G.set(tl, B.footL * 4); G.set(tr, B.footR * 4);
        if (k_ > .001) { ypr(q0, 0, .12, 0); slerp(G, B.footL * 4, G, B.footL * 4, q0, 0, k_); ypr(q0, 0, -.1, -.85); slerp(G, B.footR * 4, G, B.footR * 4, q0, 0, k_); } local(B.toeL); local(B.toeR); if (k_ > .5) { ypr(q0, 0, -.1, .25); slerp(G, B.toeR * 4, G, B.toeR * 4, q0, 0, k_ * 2 - 1); }
      }
      upper(u, s, t, g, lean, moving, act, at);
      if (s.prone > .005) { keep.set(G); keepP.set(P); lie(u, s, t, g, near); for (let i = 0; i < NB; i++) slerp(G, i * 4, keep, i * 4, G, i * 4, s.prone); for (let i = 0; i < P.length; i++) P[i] = mix(keepP[i], P[i], s.prone) + (i % 3 === 1 ? .12 * sin(s.prone * PI) : 0); }
    }
  }
  const keep = new Float32Array(NB * 4), keepP = new Float32Array(NB * 3), chestQ = new Float32Array(4);
  function trunk(yaw, pitch, roll, hx, hy_, hz) { ypr(chestQ, 0, yaw, pitch, roll); if (hx || hz) { frame(q0, 0, 1, hx, 0, 0, hz, 1); mul(chestQ, 0, q0, 0, chestQ, 0); } child(B.spine); slerp(G, B.spine * 4, G, 0, chestQ, 0, .36); child(B.chest); slerp(G, B.chest * 4, G, 0, chestQ, 0, .74); child(B.upchest); G.set(chestQ, B.upchest * 4); }
  function skull(yaw, pitch, roll) { child(B.neck); ypr(q1, 0, yaw, pitch, roll); slerp(G, B.neck * 4, G, B.upchest * 4, q1, 0, .5); child(B.head); G.set(q1, B.head * 4); }
  function upper(u, s, t, g, lean, moving, act, at) {
    const swing = sin((s.phase) * tau) * moving, breath = sin(t * 1.7 + s.seed * 9), aim = s.aim, long = g && !g.small, busy = act === "throw" || act === "melee" || act === "reload" || act === "revive" || act === "mount"; let blade = g ? (long ? -.42 * aim - .16 * (1 - aim) : 0) : 0, bow = -.10 * s.crouch - lean - .05 * aim + s.pitch * .55, yaw = swing * mix(.05, .16, s.run) * (1 - aim); let roll = 0;
    const th = act === "throw" ? key(at / .95, [[0, 0, 0], [.34, -.75, .12], [.55, .45, -.30], [1, 0, 0]]) : null; if (th) { blade += th(1); bow += th(2); } const me = act === "melee" ? key(at / .55, [[0, 0, 0], [.25, -.45, .05], [.5, .55, -.15], [1, 0, 0]]) : null; if (me) { blade += me(1); bow += me(2); } if (act === "revive") bow = -.55 + .03 * sin(t * 6);
    const since = t - (u.fired ?? -9), kick = since < .25 ? exp(-since * 22) * (1 - exp(-since * 160)) : 0, hurt = t - (u.hitAt ?? -9); let fx = 0, fz = 0; if (hurt < .45) { const k = sin(min(1, hurt / .45) * PI) * .28 * (1 - hurt), sy = sin(u.yaw), cy = cos(u.yaw); fz = -(u.hitX * sy + u.hitZ * cy) * k; fx = -(u.hitX * cy - u.hitZ * sy) * k; }
    trunk(blade + yaw, bow + breath * .006 + kick * .03, 0, -fx, 0, fz); skull(yaw * .2, s.pitch * .9 - .04 * aim, long ? -.16 * aim : 0); child(B.clavL); child(B.clavR); G.set(chestQ, B.clavL * 4); G.set(chestQ, B.clavR * 4); child(B.armL); child(B.armR);
    const sx = (P[B.armL * 3] + P[B.armR * 3]) / 2, sy_ = (P[B.armL * 3 + 1] + P[B.armR * 3 + 1]) / 2, sz = (P[B.armL * 3 + 2] + P[B.armR * 3 + 2]) / 2;
    if (!g || act === "mount" || act === "revive") {
      if (act === "mount") { const p = s.pitch * .5; grasp("R", sx - .10, sy_ - .16 + p * .3, sz + .46, 0, 1, .1, 1, 0, .1, -.6, -.7, -.2); grasp("L", sx + .10, sy_ - .16 + p * .3, sz + .46, 0, 1, .1, -1, 0, .1, .6, -.7, -.2); }
      else if (act === "revive") { const k = .02 * sin(t * 11); grasp("R", sx - .02, sy_ - .46 + k, sz + .34, .2, .2, 1, 0, -1, 0, -1, -.1, -.2); grasp("L", sx + .03, sy_ - .43 + k, sz + .35, -.2, .2, 1, 0, -1, 0, 1, -.1, -.2); }
      else for (const S of ["L", "R"]) { const a = B["arm" + S], f = B["fore" + S], h = B["hand" + S], w = B["twist" + S]; local(a); local(f); local(h); slerp(G, w * 4, G, f * 4, G, h * 4, .4); child(w); }
      if (g) sling(); else P[GUN * 3 + 1] = -99; if (act === "throw" && !g) toss(at / .95, sx, sy_, sz); return;
    }
    // The gun leads, the hands follow. x is his left.
    gw = 0; const bob = moving * (1 - aim * .75) * .012 * mix(1, 2.2, s.run), by = abs(swing) * bob, bx = swing * bob * .8, sho = B.armR * 3, p = s.pitch;
    if (g.one) { hold(1, sx - .20 + bx, sy_ - .30 + by, sz + .26, .1, -.2, 0); hold(s.run, sx - .20, sy_ - .24 + by * 3, sz + .24, .2, .3, 0); }
    else if (g.small) { hold(1, sx - .06, sy_ - .20 + by, sz + .34, .12, -.45, 0); hold(s.run, sx - .12, sy_ - .22 + by * 2, sz + .26, .5, .5, 0); hold(aim, sx - .02, sy_ + .075 + sin(p) * .56, sz + cos(p) * .54 - .02, 0, p, 0); }
    else if (g.tube) { hold(1, sx - .15, sy_ - .14 + by, sz + .20, .45, .32, 0); hold(s.run, sx - .14, sy_ - .20 + by * 2, sz + .20, .75, .50, .1); hold(aim, P[sho] + .035, P[sho + 1] + .055 + sin(p) * .25, P[sho + 2] + .06 + cos(p) * .22, 0, p, 0); }
    else { hold(1, sx - .10 + bx, sy_ - .22 + by, sz + .20, .62, -.62, .10); hold(s.run, sx - .13 + bx, sy_ - .20 + by * 2, sz + .22, .95, .55, .15); const c = cos(p), n = sin(p), b = g.butt; hold(aim, P[sho] + .052, P[sho + 1] - .008 + n * (b + .03), P[sho + 2] + .062 + c * (b + .02), 0, p, .06); }
    if (kick) { ypr(q0, 0, 0, kick * .05 * (g.small ? 3 : 1)); mul(gunQ, 0, gunQ, 0, q0, 0); turn(a0, 0, gunQ, 0, 0, 0, -kick * .035); for (let k = 0; k < 3; k++) gunP[k] += a0[k]; }
    let lx = g.L[0], ly = g.L[1], lz = g.L[2], under = 1, free = null;
    if (act === "reload") { const r = clamp(at / g.reload), w = smooth(min(r / .12, (1 - r) / .12)); hold(w, sx - .07, sy_ - .13, sz + .27, .30, .28, .42); const K = key(r, RELOAD); under = K(4); lx = mix(-K(1), lx, under); ly = mix(K(2), ly, under); lz = mix(K(3), lz, under); }
    if (me) { const w = smooth(min(at / .12, (.55 - at) / .15)); const K = key(at / .55, [[0, 0, 0, 0], [.28, -.14, -.05, .10], [.5, .06, .02, .46], [1, 0, 0, 0]]); hold(w, sx - .06 + K(1), sy_ - .02 + K(2), sz + .20 + K(3), 1.25, .7, .2); }
    if (th) { hold(smooth(min(at / .15, (.95 - at) / .2)), sx + .16, sy_ - .24, sz + .20, .15, -.9, .2); }
    const X = (o, x, y, z) => { turn(o, 0, gunQ, 0, -x, y, -z); }, put = (S, x, y, z, up, face, px, py, pz) => { X(a0, x, y, z); X(a1, ...up); X(a2, ...face); grasp(S, gunP[0] + a0[0], gunP[1] + a0[1], gunP[2] + a0[2], a1[0], a1[1], a1[2], a2[0], a2[1], a2[2], px, py, pz); };
    if (th) { toss(at / .95, sx, sy_, sz); put("L", g.L[0], g.L[1] - .015, g.L[2], [0, 0, -1], [.5, 1, 0], .5, -1, -.1); }
    else { put("R", g.R[0], g.R[1], g.R[2], [0, 1, -.22], [-1, 0, 0], -.75, -.75 + .3 * aim, -.35); if (g.one) for (const n of [B.armL, B.foreL, B.handL]) { local(n); if (n === B.foreL) child(B.handL); } else if (g.small) put("L", g.L[0], g.L[1], g.L[2], [0, 1, -.35], [1, .1, .25], .6, -1, -.2); else put("L", lx, ly - .022, lz, [0, .15, -1], [mix(.8, .45, under), .9, 0], .45, -1, -.12); }
    // From the figure's axes to the gun's own (barrel along -z).
    q0[0] = 0; q0[1] = 1; q0[2] = 0; q0[3] = 0; mul(G, GUN * 4, gunQ, 0, q0, 0); P.set(gunP, GUN * 3);
  }
  function toss(r, sx, sy, sz) { const K = key(r, [[0, -.12, -.20, .30], [.16, -.10, -.10, .22], [.36, -.42, .18, -.22], [.50, -.30, .42, .10], [.60, -.12, .24, .52], [.78, .10, -.25, .42], [1, -.12, -.20, .30]]); grasp("R", sx + K(1), sy + K(2), sz + K(3), .3, .9, .2, .2, 0, 1, -.9, -.2, -.5); }
  function sling() { turn(a0, 0, G, B.chest * 4, -.02, .10, -.30); for (let k = 0; k < 3; k++) P[GUN * 3 + k] = P[B.chest * 3 + k] + a0[k]; frame(q0, 0, 0, 0, 1, 0, 1, 0); q1[0] = q1[1] = q1[2] = 0; basis(q1, 0, 0, 0, 1, -.77, .64, 0, -.64, -.77, 0); mul(G, GUN * 4, G, B.chest * 4, q1, 0); }
  function lie(u, s, t, g, near) {
    const go = clamp(s.sp / .5), c = sin(s.phase * tau * 2) * go, slope = s.land ? s.slope : 0; ypr(G, 0, c * .10, -PI / 2 + slope + .06); P[0] = c * .02; P[1] = .155; P[2] = -.62; const by = i => { P[1] = .155 + i * 0; };
    by(0); for (const [S, k] of [["L", 1], ["R", -1]]) { const m = legOf[S]; child(m.a); const q = max(0, k * c) * .34; reach(m, k * (.20 + q * .5), .085 - slope * .9, -.62 - .90 + q, k * 1, .15 + q, .2); ypr(G, m.c * 4, k * .9, -PI / 2 - .35 + slope); const o = B["toe" + S]; child(o); G.copyWithin(o * 4, m.c * 4, m.c * 4 + 4); }
    ypr(chestQ, 0, c * -.08, -PI / 2 + .34 + slope); child(B.spine); slerp(G, B.spine * 4, G, 0, chestQ, 0, .45); child(B.chest); slerp(G, B.chest * 4, G, 0, chestQ, 0, .85); child(B.upchest); G.set(chestQ, B.upchest * 4); child(B.neck); ypr(q1, 0, 0, s.pitch * .8 + .02, -.10); ypr(q2, 0, 0, -.75); G.set(q2, B.neck * 4); child(B.head); G.set(q1, B.head * 4);
    for (const n of [B.clavL, B.clavR]) { child(n); G.set(chestQ, n * 4); } child(B.armL); child(B.armR); const h = P[B.head * 3 + 1], z = P[B.head * 3 + 2], since = t - (u.fired ?? -9), kick = since < .25 ? exp(-since * 22) : 0;
    if (!g) { grasp("R", -.22, .07, z + .16 + c * .10, 0, .1, 1, 0, -1, 0, -1, .2, -.2); grasp("L", .22, .07, z + .16 - c * .10, 0, .1, 1, 0, -1, 0, 1, .2, -.2); P[GUN * 3 + 1] = -99; return; }
    gw = 0; hold(1, -.075, h - .005 + c * .012, z + .24 - kick * .03, c * .05, s.pitch, .04); if (g.small) gunP[2] += .22; if (g.tube) { gunP[0] = -.17; gunP[1] += .06; }
    let L = g.L, lift = -.022; const r = u.act === "reload" ? clamp((t - u.actAt) / g.reload) : 0, K = r > 0 ? key(r, RELOAD) : null; if (K) { hold(.6 * smooth(min(r / .12, (1 - r) / .12)), -.06, h - .02, z + .26, .2, .1, .5); L = [mix(-K(1), g.L[0], K(4)), mix(max(-.16, K(2)), g.L[1], K(4)), mix(K(3), g.L[2], K(4))]; }
    const X = (o, x, y, z) => turn(o, 0, gunQ, 0, -x, y, -z), put = (S, p, up, face, ...pole) => { X(a0, p[0], p[1] + (S === "L" ? lift : 0), p[2]); X(a1, ...up); X(a2, ...face); grasp(S, gunP[0] + a0[0], gunP[1] + a0[1], gunP[2] + a0[2], a1[0], a1[1], a1[2], a2[0], a2[1], a2[2], ...pole); };
    put("R", g.R, [0, 1, -.22], [-1, 0, 0], -1, -.55, 0); put("L", L, [0, .15, -1], [.6, .9, 0], .8, -.8, 0); q0[0] = 0; q0[1] = 1; q0[2] = 0; q0[3] = 0; mul(G, GUN * 4, gunQ, 0, q0, 0); P.set(gunP, GUN * 3);
  }
  function sit(u, t, g) {
    ypr(G, 0, 0, .10); P[0] = 0; P[1] = .10; P[2] = 0; for (const [S, k] of [["L", 1], ["R", -1]]) { const m = legOf[S]; child(m.a); reach(m, k * .14, -.30, .58, k * .25, 1, .3); ypr(G, m.c * 4, k * .12, .15); const o = B["toe" + S]; child(o); G.copyWithin(o * 4, m.c * 4, m.c * 4 + 4); }
    trunk(0, .06, 0, 0, 0, 0); skull(clamp(u.look || 0, -1, 1), u.pitch * .7, 0); for (const n of [B.clavL, B.clavR]) { child(n); G.set(chestQ, n * 4); } child(B.armL); child(B.armR); const w = u.steer || 0; grasp("R", -.16 * cos(w), .40 + .16 * sin(w), .44, 0, 1, .45, 1, 0, 0, -.6, -1, 0); grasp("L", .16 * cos(w), .40 - .16 * sin(w), .44, 0, 1, .45, -1, 0, 0, .6, -1, 0); if (g) sling(); else P[GUN * 3 + 1] = -99;
  }
  // ---- The dead: fifteen points on rods that fall, slide and come to rest on whatever is below ----
  const N = { hips: 0, chest: 1, head: 2, sL: 3, eL: 4, hL: 5, sR: 6, eR: 7, hR: 8, tL: 9, kL: 10, fL: 11, tR: 12, kR: 13, fR: 14 }, from = [0, B.neck, B.head, B.armL, B.foreL, B.handL, B.armR, B.foreR, B.handR, B.thighL, B.shinL, B.footL, B.thighR, B.shinR, B.footR], fat = [.12, .12, .10, .09, .05, .045, .09, .05, .045, .10, .065, .055, .10, .065, .055];
  const rods = [[0, 1], [0, 9], [0, 12], [9, 12], [1, 3], [1, 6], [3, 6], [3, 9], [6, 12], [3, 12], [6, 9], [1, 2], [3, 4], [4, 5], [6, 7], [7, 8], [9, 10], [10, 11], [12, 13], [13, 14]], apart = [[2, 3, .20], [2, 6, .20], [3, 5, .22], [6, 8, .22], [9, 11, .34], [12, 14, .34], [10, 13, .13], [11, 14, .12], [5, 0, .20], [8, 0, .20], [2, 0, .50], [10, 3, .42], [13, 6, .42]];
  function fall(u, s, t) {
    const d = u.dead, r = s.rag = { p: new Float32Array(45), o: new Float32Array(45), len: [], still: 0, at: t, done: false, nl: [0, 0, 0], floor: new Float32Array(15), gun: null }, j = s.joint, w = clamp(hypot(d.x || 0, d.y || 0, d.z || 0), 0, 9), h = 1 / 60;
    for (let i = 0; i < 15; i++) { const b = from[i] * 3; for (let k = 0; k < 3; k++) r.p[i * 3 + k] = j[b + k]; if (i === 2) { const a = s.world, o = from[2] * 12; for (let k = 0; k < 3; k++) r.p[6 + k] += a[o + k * 4 + 1] * .11; } }
    for (const [a, b] of rods) r.len.push(hypot(r.p[a * 3] - r.p[b * 3], r.p[a * 3 + 1] - r.p[b * 3 + 1], r.p[a * 3 + 2] - r.p[b * 3 + 2]));
    const heavy = { head: [2, 1], chest: [1, 3, 6], belly: [0, 1], arm: [6, 7], leg: [13, 10] }[d.part] || [1, 3, 6]; for (let i = 0; i < 15; i++) { const k = heavy.includes(i) ? .62 : i > 8 ? .06 : .26, up = i > 8 ? 0 : .1; r.o[i * 3] = r.p[i * 3] - ((u.vx || 0) * .8 + (d.x || 0) * k) * h; r.o[i * 3 + 1] = r.p[i * 3 + 1] - ((d.y || 0) * k + w * up * .3) * h; r.o[i * 3 + 2] = r.p[i * 3 + 2] - ((u.vz || 0) * .8 + (d.z || 0) * k) * h; }
    // Knees go first, one a little before the other.
    const sy = sin(u.yaw), cy = cos(u.yaw), one = hash(u.slot, floor(t * 7)) < .5 ? 10 : 13; if (d.part === "leg") { r.o[one * 3] += sy * .02; r.o[one * 3 + 2] += cy * .02; } r.o[one * 3] += sy * .016; r.o[one * 3 + 2] += cy * .016; r.o[(23 - one) * 3] += sy * .008; r.o[(23 - one) * 3 + 2] += cy * .008; r.twist = (hash(u.slot, 3) - .5) * .02;
    if (u.gun) { const a = arm(u.gun), g = s.world, o = GUN * 12, x = g[o + 3], y = g[o + 7], z = g[o + 11], X = x + (d.x || 0) * .06 + (u.vx || 0) * .15 - cy * .25, Z = z + (d.z || 0) * .06 + (u.vz || 0) * .15 + sy * .25, f = W.solid.floorAt(X, Z, max(y, u.y + .4)); r.gun = { x, y, z, X, Y: f + .035, Z, q: [G[96], G[97], G[98], G[99]], at: t, yaw: u.yaw + (hash(u.slot, 9) - .5) * 2.4, id: u.gun }; mat3(g, o, r.gun.q); u.dropped = { gun: u.gun, x: X, y: f + .035, z: Z, yaw: r.gun.yaw }; }
  }
  const mat3 = (m, o, q) => { basis(q, 0, m[o], m[o + 4], m[o + 8], m[o + 1], m[o + 5], m[o + 9], m[o + 2], m[o + 6], m[o + 10]); };
  function tumble(u, s, dt, t) {
    const r = s.rag, p = r.p, o = r.o; if (!r.done) {
      const n = clamp(Math.round(dt * 60), 1, 3), age = t - r.at; for (let i = 0; i < 15; i++) r.floor[i] = W.solid.floorAt(p[i * 3], p[i * 3 + 2], p[i * 3 + 1] + .25, .02);
      for (let step = 0; step < n; step++) { let fast = 0; for (let i = 0; i < 15; i++) { const k = i * 3, low = p[k + 1] <= r.floor[i] + fat[i] + .004, f = low ? .74 : .990; const vx = clamp((p[k] - o[k]) * f, -.2, .2), vy = clamp((p[k + 1] - o[k + 1]) * .992, -.25, .2), vz = clamp((p[k + 2] - o[k + 2]) * f, -.2, .2); fast = max(fast, abs(vx) + abs(vy) + abs(vz)); o[k] = p[k]; o[k + 1] = p[k + 1]; o[k + 2] = p[k + 2]; p[k] += vx; p[k + 1] += vy - 9.8 / 3600 * (i < 9 && age < .16 ? .75 : 1); p[k + 2] += vz; }
        for (let q = 0; q < 5; q++) { for (let c = 0; c < rods.length; c++) rod(p, rods[c][0], rods[c][1], r.len[c], 0); for (const c of apart) rod(p, c[0], c[1], c[2], 1); for (let i = 0; i < 15; i++) { const k = i * 3, f = r.floor[i] + fat[i]; if (p[k + 1] < f) p[k + 1] = f; } }
        if (age > .8 && fast < .0035) { if (++r.still > 24) r.done = true; } else r.still = 0; if (age > 4.5) r.done = true; }
      // Not through a wall: the hips stop, the rest follows its rods.
      const hx = s.wasX ?? p[0], hz = s.wasZ ?? p[2], dx = p[0] - hx, dz = p[2] - hz, l = hypot(dx, dz); if (l > .001) { const w = W.solid.ray(hx, p[1] + .15, hz, dx / l, 0, dz / l, l + .16, { land: false }); if (w && w.ny < .5) for (let i = 0; i < 15; i++) { p[i * 3] -= dx; p[i * 3 + 2] -= dz; o[i * 3] = p[i * 3]; o[i * 3 + 2] = p[i * 3 + 2]; } } s.wasX = p[0]; s.wasZ = p[2];
    }
    // Rods to bones, straight in world space.
    const D = (a, b, v) => { v[0] = p[b * 3] - p[a * 3]; v[1] = p[b * 3 + 1] - p[a * 3 + 1]; v[2] = p[b * 3 + 2] - p[a * 3 + 2]; }, up = (k, y, x) => { const l = 1 / (hypot(...y) || 1), Y = [y[0] * l, y[1] * l, y[2] * l], d = x[0] * Y[0] + x[1] * Y[1] + x[2] * Y[2]; let X = [x[0] - Y[0] * d, x[1] - Y[1] * d, x[2] - Y[2] * d]; const m = 1 / (hypot(...X) || 1); X = X.map(v => v * m); basis(G, k, ...X, ...Y, X[1] * Y[2] - X[2] * Y[1], X[2] * Y[0] - X[0] * Y[2], X[0] * Y[1] - X[1] * Y[0]); };
    D(0, 1, a0); D(12, 9, a1); up(0, a0, a1); P[0] = p[0]; P[1] = p[1]; P[2] = p[2]; D(6, 3, a1); up(B.upchest * 4, a0, a1); child(B.spine); slerp(G, B.spine * 4, G, 0, G, B.upchest * 4, .35); child(B.chest); slerp(G, B.chest * 4, G, 0, G, B.upchest * 4, .7); child(B.upchest); child(B.neck); D(1, 2, a2); up(B.head * 4, a2, a1); slerp(G, B.neck * 4, G, B.upchest * 4, G, B.head * 4, .5); child(B.head);
    for (const n of [B.clavL, B.clavR]) { child(n); G.copyWithin(n * 4, B.upchest * 4, B.upchest * 4 + 4); }
    const M = [[armOf.L, 3, 4, 5, 1], [armOf.R, 6, 7, 8, 1], [legOf.L, 9, 10, 11, -1], [legOf.R, 12, 13, 14, -1]]; r.hinge ??= M.map(() => [0, 0, 0]);
    for (let i = 0; i < 4; i++) { const [m, a, b, c, sg] = M[i]; child(m.a); D(a, b, a2); D(b, c, a3); const e = i < 2 ? B.upchest : 0, z = r.hinge[i]; turn(a4, 0, G, e * 4, 0, 0, sg); let nx = a2[1] * a3[2] - a2[2] * a3[1], ny = a2[2] * a3[0] - a2[0] * a3[2], nz = a2[0] * a3[1] - a2[1] * a3[0]; const fx = a2[1] * a4[2] - a2[2] * a4[1], fy = a2[2] * a4[0] - a2[0] * a4[2], fz = a2[0] * a4[1] - a2[1] * a4[0], k = nx * fx + ny * fy + nz * fz < 0 ? 0 : 6; nx = nx * k + fx * .6; ny = ny * k + fy * .6; nz = nz * k + fz * .6; const l = 1 / (hypot(nx, ny, nz) || 1); if (z[0] || z[1] || z[2]) { nx = nx * l * .3 + z[0] * .7; ny = ny * l * .3 + z[1] * .7; nz = nz * l * .3 + z[2] * .7; } else { nx *= l; ny *= l; nz *= l; } z[0] = nx; z[1] = ny; z[2] = nz; bones(m, a2[0], a2[1], a2[2], a3[0], a3[1], a3[2], nx, ny, nz); G.copyWithin(m.c * 4, m.b * 4, m.b * 4 + 4); }
    for (const S of ["L", "R"]) { const w = B["twist" + S], f = B["fore" + S], o_ = B["toe" + S], q = B["foot" + S]; child(w); G.copyWithin(w * 4, f * 4, f * 4 + 4); // toes fall outward
      ypr(q0, 0, S === "L" ? .5 : -.5, -.35); mul(q3, 0, G, q * 4, q0, 0); G.set(q3, q * 4); child(o_); G.copyWithin(o_ * 4, q * 4, q * 4 + 4); }
    const g = r.gun; if (g && u.gun === g.id) { const k = min(1, (t - g.at) / .42), e = k * k; ypr(q1, 0, g.yaw, 0, PI / 2 * .97); slerp(G, GUN * 4, g.q, 0, q1, 0, smooth(k)); P[GUN * 3] = mix(g.x, g.X, k); P[GUN * 3 + 1] = mix(g.y, g.Y, e); P[GUN * 3 + 2] = mix(g.z, g.Z, k); } else P[GUN * 3 + 1] = -999;
  }
  function rod(p, a, b, l, only) { a *= 3; b *= 3; const x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], d = hypot(x, y, z) || 1e-4; if (only && d >= l) return; const k = (d - l) / d * .5; p[a] += x * k; p[a + 1] += y * k; p[a + 2] += z * k; p[b] -= x * k; p[b + 1] -= y * k; p[b + 2] -= z * k; }
  // ---- Bones to texture: world matrix of each bone times its inverse rest ----
  function write(u, s, world) {
    const M = s.world, J = s.joint, row = u.slot * WIDE * 4, k = s.size, a = world ? 0 : u.yaw + PI, c = cos(a) * (world ? 1 : k), n = sin(a) * (world ? 1 : k), ux = world ? 0 : u.x, uy = world ? 0 : u.y, uz = world ? 0 : u.z, K = world ? 1 : k;
    for (let b = 0; b < NB; b++) { const i = b * 4, x = G[i], y = G[i + 1], z = G[i + 2], w = G[i + 3], p = b * 3, xx = 1 - 2 * (y * y + z * z), xy = 2 * (x * y - w * z), xz = 2 * (x * z + w * y), yx = 2 * (x * y + w * z), yy = 1 - 2 * (x * x + z * z), yz = 2 * (y * z - w * x), zx = 2 * (x * z - w * y), zy = 2 * (y * z + w * x), zz = 1 - 2 * (x * x + y * y), px = P[p], py = P[p + 1], pz = P[p + 2], o = b * 12;
      M[o] = c * xx + n * zx; M[o + 1] = c * xy + n * zy; M[o + 2] = c * xz + n * zz; M[o + 3] = c * px + n * pz + ux; M[o + 4] = yx * K; M[o + 5] = yy * K; M[o + 6] = yz * K; M[o + 7] = py * K + uy; M[o + 8] = c * zx - n * xx; M[o + 9] = c * zy - n * xy; M[o + 10] = c * zz - n * xz; M[o + 11] = c * pz - n * px + uz;
      J[p] = M[o + 3]; J[p + 1] = M[o + 7]; J[p + 2] = M[o + 11]; const rx = b < 24 ? rest[p] : 0, ry = b < 24 ? rest[p + 1] : 0, rz = b < 24 ? rest[p + 2] : 0; for (let e = 0; e < 12; e += 4) { rigs[row + o + e] = M[o + e]; rigs[row + o + e + 1] = M[o + e + 1]; rigs[row + o + e + 2] = M[o + e + 2]; rigs[row + o + e + 3] = M[o + e + 3] - M[o + e] * rx - M[o + e + 1] * ry - M[o + e + 2] * rz; } }
    s.x = u.x; s.y = u.y; s.z = u.z;
  }
  function shift(u, s) { const dx = u.x - s.x, dy = u.y - s.y, dz = u.z - s.z; if (!dx && !dy && !dz) return; const row = u.slot * WIDE * 4; for (let b = 0; b < NB; b++) { const o = row + b * 12; rigs[o + 3] += dx; rigs[o + 7] += dy; rigs[o + 11] += dz; const m = b * 12; s.world[m + 3] += dx; s.world[m + 7] += dy; s.world[m + 11] += dz; const j = b * 3; s.joint[j] += dx; s.joint[j + 1] += dy; s.joint[j + 2] += dz; } s.x = u.x; s.y = u.y; s.z = u.z; }
  // ---- Who is who ----
  const kits = ["rifle", "support", "sniper", "rocket", "medic"];
  function make({ nation = "nord", kit = "rifle", seed = Math.random() * 1e6 | 0 } = {}) {
    const slot = slots.indexOf(null); if (slot < 0) return null; if (!dress[nation]) nation = "nord"; if (!kits.includes(kit)) kit = "rifle"; const r = W.random(seed + 11), head = nation + (r() < .5 ? 0 : 1), masked = r() < { nord: .30, jade: .25, sahra: .55, savan: .22, selva: .35 }[nation];
    const s = { seed: r() * 7, size: .97 + r() * .06, sp: 0, crouch: 0, prone: 0, aim: 0, run: 0, pitch: 0, side: 0, back: 1, phase: r(), lod: 3, shade: 3, next: 0, late: 0, world: new Float32Array(NB * 12), joint: new Float32Array(NB * 3), x: 0, y: 0, z: 0, land: false, gl: 0, gr: 0, slope: 0, gun: null, d: 1e9, fresh: true, rag: null, parts: ["body", kit, kit === "sniper" ? "h_boonie" : "h_" + nation, "f_" + head, ...(masked ? ["m_" + head] : [])] };
    const u = { nation, kit, seed, slot, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, vx: 0, vz: 0, stance: 0, gun: null, aiming: false, act: null, actAt: 0, fired: -9, hitAt: -9, hitX: 0, hitZ: 0, dead: null, show: true, s, eye: o => eye(u, o), muzzle: (o, d) => muzzle(u, o, d) };
    const row = slot * WIDE * 4 + PAL * 4, D = dress[nation], tone = .92 + r() * .16; for (let i = 0; i < 14; i++) { const c = code(i === 9 ? W.nations?.[nation]?.tint ?? 0x888888 : D[i]); for (let k = 0; k < 3; k++) rigs[row + i * 4 + k] = c[k] * (i === 9 ? 1 : i < 4 ? tone : .95 + .1 * hash(seed, i)); } slots[slot] = u; list.push(u); dirty = true; return u;
  }
  function free(u) { if (slots[u.slot] !== u) return; slots[u.slot] = null; list.splice(list.indexOf(u), 1); dirty = true; }
  // Points a brain may ask for at any moment, whether he is drawn or not.
  function eye(u, o = V()) { const c = u.s.crouch, p = u.s.prone, k = u.s.size, h = mix(mix(1.655, 1.13, c), .40, p) * k, f = mix(.09, .06, p); return u.act === "seat" ? o.set(u.x, u.y + .82, u.z) : o.set(u.x - sin(u.yaw) * f, u.y + h, u.z - cos(u.yaw) * f); }
  function muzzle(u, o = V(), d) { const s = u.s, g = u.gun && arm(u.gun), M = s.world, a = GUN * 12, cp = cos(u.pitch); d?.set(-sin(u.yaw) * cp, sin(u.pitch), -cos(u.yaw) * cp); if (g && s.aim > .7 && s.lod < 3 && !u.act) { const [x, y, z] = g.muzzle; return o.set(M[a] * x + M[a + 1] * y + M[a + 2] * z + M[a + 3] + u.x - s.x, M[a + 4] * x + M[a + 5] * y + M[a + 6] * z + M[a + 7] + u.y - s.y, M[a + 8] * x + M[a + 9] * y + M[a + 10] * z + M[a + 11] + u.z - s.z); } eye(u, o); const l = g ? .35 - g.zmin * .8 : .5; o.x += -sin(u.yaw) * cp * l + cos(u.yaw) * .12; o.y += sin(u.pitch) * l - .11; o.z += -cos(u.yaw) * cp * l - sin(u.yaw) * .12; return o; }
  // ---- Being hit: capsules on the joints of the pose last shown ----
  const caps = [[B.head, -1, .105, "head"], [B.chest, B.neck, .175, "chest"], [B.hips, B.chest, .16, "belly"], [B.armL, B.foreL, .062, "arm"], [B.armR, B.foreR, .062, "arm"], [B.foreL, B.handL, .052, "arm"], [B.foreR, B.handR, .052, "arm"], [B.thighL, B.shinL, .092, "leg"], [B.thighR, B.shinR, .092, "leg"], [B.shinL, B.footL, .068, "leg"], [B.shinR, B.footR, .068, "leg"]], got = { t: 0, part: "" };
  function hit(u, ox, oy, oz, dx, dy, dz, far = 1e9) {
    const s = u.s, cx = u.x - ox, cy = u.y + .9 - oy, cz = u.z - oz, m = cx * dx + cy * dy + cz * dz; if (m < -1.5 || m > far + 1.5 || cx * cx + cy * cy + cz * cz - m * m > 2.2) return null; if (s.fresh) solve(u, s, .016, W.S.t, false); const J = s.joint, M = s.world, X = u.x - s.x, Y = u.y - s.y, Z = u.z - s.z, dead = !!s.rag; let best = far, part = null; const e = dead ? 0 : 1;
    for (const [a, b, r, name] of caps) { const i = a * 3; let ax = J[i] + X * e, ay = J[i + 1] + Y * e, az = J[i + 2] + Z * e, bx, by, bz; if (b < 0) { const o = a * 12; ax += M[o + 1] * .05 + M[o + 2] * .025; ay += M[o + 5] * .05 + M[o + 6] * .025; az += M[o + 9] * .05 + M[o + 10] * .025; bx = ax + M[o + 1] * .09; by = ay + M[o + 5] * .09; bz = az + M[o + 9] * .09; } else { const j = b * 3; bx = J[j] + X * e; by = J[j + 1] + Y * e; bz = J[j + 2] + Z * e; } const t = capsule(ox, oy, oz, dx, dy, dz, ax, ay, az, bx, by, bz, r); if (t >= 0 && t < best) { best = t; part = name; } }
    if (!part) return null; got.t = best; got.part = part; return got;
  }
  function capsule(ox, oy, oz, dx, dy, dz, ax, ay, az, bx, by, bz, r) { const ex = bx - ax, ey = by - ay, ez = bz - az, px = ox - ax, py = oy - ay, pz = oz - az, ee = ex * ex + ey * ey + ez * ez, ed = ex * dx + ey * dy + ez * dz, ep = ex * px + ey * py + ez * pz, dp = dx * px + dy * py + dz * pz, pp = px * px + py * py + pz * pz, a = ee - ed * ed; let b = ee * dp - ep * ed, c = ee * pp - ep * ep - r * r * ee, h = b * b - a * c; if (h >= 0 && a > 1e-9) { const t = (-b - sqrt(h)) / a, y = ep + t * ed; if (y > 0 && y < ee) return t; } const end = ed * 0 + (ep < ee / 2 ? 0 : 1); let best = -1; for (let i = 0; i < 2; i++) { const qx = ox - (i ? bx : ax), qy = oy - (i ? by : ay), qz = oz - (i ? bz : az); b = dx * qx + dy * qy + dz * qz; h = b * b - (qx * qx + qy * qy + qz * qz - r * r); if (h > 0) { const t = -b - sqrt(h); if (t >= 0 && (best < 0 || t < best)) best = t; } } return best; }
  const drop = u => u.dropped || { gun: u.gun, x: u.x, y: W.solid.floorAt(u.x, u.z, u.y + .5) + .035, z: u.z, yaw: u.yaw };
  function solve(u, s, dt, t, near) {
    if (s.fresh) { dt = 1; s.fresh = false; }
    if (u.dead) { if (!s.rag) { s.x || (pose(u, s, dt, t, false), write(u, s, false)); shift(u, s); G[GUN * 4 + 3] = G[GUN * 4 + 3] || 1; fall(u, s, t); } tumble(u, s, dt, t); write(u, s, true); return; } if (s.rag) { s.rag = null; s.wasX = s.wasZ = undefined; u.dropped = null; }
    if (near) { const h = W.height(u.x, u.z); s.land = abs(h - u.y) < .12; if (s.land) { const l = B.footL * 3, r = B.footR * 3, J = s.joint; s.gl = clamp(W.height(J[l], J[l + 2]) - u.y, -.35, .35); s.gr = clamp(W.height(J[r], J[r + 2]) - u.y, -.35, .35); const a = -sin(u.yaw), b = -cos(u.yaw); s.slope = clamp(Math.atan2(W.height(u.x + a * .5, u.z + b * .5) - W.height(u.x - a * 1.2, u.z - b * 1.2), 1.7), -.7, .7); } } else s.land = false;
    pose(u, s, dt, t, near); write(u, s, false);
  }
  // ---- The frame ----
  let dirty = true; const planes = new T.Frustum(), view = new T.Matrix4(), seen = [], ball = new T.Sphere(); const stats = { tris: 0, shade: 0, drawn: 0, ms: 0, rebuilds: 0 };
  const caps_ = { near: 4, mid: 13 }, reachN = 13, reachM = 46;
  function frame_(dt, t) {
    if (!raw || !list.length) { mesh.visible = false; return; } mesh.visible = true; const a = performance.now(), cam = W.cam, C = cam.position; cam.updateMatrixWorld(); planes.setFromProjectionMatrix(view.multiplyMatrices(cam.projectionMatrix, view.copy(cam.matrixWorld).invert())); const zoom = Math.tan(cam.fov * PI / 360) / .81, fine = W.pace?.detail ?? 1; let moved = false; seen.length = 0;
    for (const u of list) { const s = u.s; s.real = hypot(u.x - C.x, u.y - C.y, u.z - C.z); s.d = s.real * zoom; ball.center.set(u.x, u.y + .9, u.z); ball.radius = s.rag ? 2 : 1.35; s.out = !u.show || !planes.intersectsSphere(ball); if (!s.out) seen.push(u); } seen.sort((p, q) => p.s.d - q.s.d); let n = 0, m = 0;
    for (const u of seen) { const s = u.s, was = s.lod, stay = was === 0 ? 1.2 : 1, keep_ = was === 1 ? 1.15 : 1; let l = 2; if (s.d < reachN * fine * stay && n < caps_.near) { l = 0; n++; } else if (s.d < reachM * fine * keep_ && m < caps_.mid) { l = 1; m++; } s.want = l; }
    for (const u of list) { const s = u.s, l = s.out ? 3 : s.want, d = !u.show ? 3 : s.real < 9 ? 1 : s.real < 34 ? 2 : 3; if (l !== s.lod || d !== s.shade || u.gun !== s.gun) { s.lod = l; s.shade = d; s.gun = u.gun; moved = true; }
      s.late += dt; const every = u.dead ? (s.rag?.done && u.gun === s.rag.held ? 30 : 1) : l === 0 ? 1 : l === 1 ? 2 : l === 2 ? (s.d > 110 ? 6 : 4) : d < 3 ? 3 : 12; if (u.dead && s.rag) s.rag.held = u.gun; if (s.fresh || (W.S.tick + u.slot) % every === 0 || u.dead && !s.rag) { solve(u, s, min(.25, s.late), t, l === 0 || l === 1 && s.d < 22); s.late = 0; } else if (!s.rag) shift(u, s); }
    if (moved || dirty) build(); texRigs.needsUpdate = true; stats.ms = mix(stats.ms, performance.now() - a, .1);
  }
  const push = (at, tag, p) => { const ix = p.ix, n = ix.length, b = tag + p.base; if (at + n > order.length) return at; for (let i = 0; i < n; i++) order[at + i] = ix[i] + b; return at + n; };
  function build() {
    dirty = false; stats.rebuilds++; let a = 0, b = SHADE, drawn = 0; for (const u of list) { const s = u.s, tag = u.slot * 1048576, g = u.gun ? arm(u.gun) : null; if (s.lod < 3) { drawn++; for (const k of s.parts) if (a < SHADE - 24000) a = push(a, tag, parts[k][s.lod]); if (g) a = push(a, tag, g.lods[s.lod]); } if (s.shade < 3) { for (const k of s.parts) if (k[0] !== "m" && (k[0] !== "f" || s.shade < 2)) b = push(b, tag, parts[k][s.shade]); if (g) b = push(b, tag, g.lods[2]); } }
    lit = a; shadeN = b - SHADE; stats.tris = a / 3; stats.shade = shadeN / 3; stats.drawn = drawn; const x = geo.index; x.clearUpdateRanges(); if (a) x.addUpdateRange(0, a); if (shadeN) x.addUpdateRange(SHADE, shadeN); x.needsUpdate = true; geo.setDrawRange(0, lit);
  }
  W.frame(80, "bodies", frame_);
  return { make, free, hit, drop, list, stats, arm, kits, nations: Object.keys(dress), mesh, bones: B };
})();
