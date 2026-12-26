// Renderer, light, sky, shadows and the one surface material. Everything is drawn straight to the
// screen in a single pass; there is no post-processing to pay for on a small chip.
Object.assign(W, (() => {
  const { V, clamp, mix, prefs } = W, canvas = document.getElementById("view");
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance", stencil: false });
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.BasicShadowMap; renderer.shadowMap.autoUpdate = false; renderer.info.autoReset = false;
  const chip = (() => { try { const g = renderer.getContext(), e = g.getExtension("WEBGL_debug_renderer_info"); return String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER)); } catch { return ""; } })(), small = /Intel(?!.*Arc)|SwiftShader|llvmpipe|Mali|Adreno|Basic Render/i.test(chip);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(prefs.fov, 1, .06, 2600); cam.rotation.order = "YXZ"; scene.add(cam);
  // Four taps blended by hand: soft enough at five centimetres a texel, a quarter of the usual price.
  T.ShaderChunk.shadowmap_pars_fragment = T.ShaderChunk.shadowmap_pars_fragment.replace("shadow = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z );", `vec2 st=shadowCoord.xy*shadowMapSize-.5,fr=fract(st),bs=(floor(st)+.5)/shadowMapSize,px=1./shadowMapSize;
    float s00=texture2DCompare(shadowMap,bs,shadowCoord.z),s10=texture2DCompare(shadowMap,bs+vec2(px.x,0.),shadowCoord.z),s01=texture2DCompare(shadowMap,bs+vec2(0.,px.y),shadowCoord.z),s11=texture2DCompare(shadowMap,bs+px,shadowCoord.z);
    vec2 rim=abs(shadowCoord.xy-.5)*2.;shadow=mix(mix(mix(s00,s10,fr.x),mix(s01,s11,fr.x),fr.y),1.,smoothstep(.86,.98,max(rim.x,rim.y)));`);
  // A light grade after the tone curve: a little more colour, a firmer middle, warm lights and cool shade.
  T.ShaderChunk.tonemapping_fragment = T.ShaderChunk.tonemapping_fragment.replace("#endif", "{vec3 g=clamp(gl_FragColor.rgb,0.,1.);float l=dot(g,vec3(.2126,.7152,.0722));g=mix(vec3(l),g,1.07);vec3 s=sqrt(max(g,0.));s=mix(s,s*s*(3.-2.*s),.34);g=s*s;gl_FragColor.rgb=max(vec3(0.),g*mix(vec3(.96,.99,1.05),vec3(1.01,1.,.985),smoothstep(.0,.55,l)));}\n#endif");
  const sun = new T.DirectionalLight(0xffffff, 3), hemi = new T.HemisphereLight(0xffffff, 0x888888, 1); sun.castShadow = true; scene.add(sun, sun.target, hemi);
  const size = small ? 1280 : 2048, reach = small ? 44 : 58; sun.shadow.mapSize.set(size, size); Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 260 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .05;
  scene.fog = new T.FogExp2(0xbfd0dc, .0011);
  const U = { padY: { value: 0 }, lamp: { value: new T.Vector4() }, lampC: { value: new T.Color() }, time: { value: 0 }, sheet: { value: null }, sunDir: { value: V(0, 1, 0) }, skyTop: { value: new T.Color() }, skyLow: { value: new T.Color() }, sunTint: { value: new T.Color() }, dusk: { value: 0 }, wind: { value: 1 } };
  const blank = new T.DataArrayTexture(new Uint8Array(4 * 32).fill(140), 1, 1, 32); blank.needsUpdate = true; U.sheet.value = blank;
  // Light of the day: named moods, picked per battle.
  const moods = {
    day: { at: [.45, .78, .30], sun: 0xfff1dc, power: 3.3, top: 0x2f6fb8, low: 0xb9d3e6, ground: 0x9a9080, amb: 1.6, fog: .00095, exp: 1.0 },
    gold: { at: [.80, .34, .28], sun: 0xffc98a, power: 3.6, top: 0x3a68a6, low: 0xf0cfa6, ground: 0x98816a, amb: 1.4, fog: .0012, exp: 1.02 },
    haze: { at: [.35, .70, -.45], sun: 0xfff0cf, power: 2.9, top: 0x6f93b4, low: 0xe2d6bd, ground: 0xa8967a, amb: 1.65, fog: .0017, exp: 1.0 },
    storm: { at: [-.4, .62, .4], sun: 0xe4ecf4, power: 1.5, top: 0x66727e, low: 0xaab4bb, ground: 0x6c6c68, amb: 1.6, fog: .0024, exp: 1.02 }
  };
  let mood = moods.day; function light(name, y) { if (y !== undefined) U.padY.value = y; mood = moods[name] || moods.day; const d = U.sunDir.value.set(...mood.at).normalize(); sun.color.set(mood.sun); sun.intensity = mood.power; hemi.color.set(mood.top).lerp(new T.Color(mood.low), .55); hemi.groundColor.set(mood.ground); hemi.intensity = mood.amb; scene.fog.color.set(mood.low); scene.fog.density = mood.fog; U.skyTop.value.set(mood.top); U.skyLow.value.set(mood.low); U.sunTint.value.set(mood.sun).multiplyScalar(mood.power / 3.3); U.dusk.value = clamp(1 - d.y * 1.6); renderer.toneMappingExposure = mood.exp; W.S.mood = name; }
  // ---- Surface material ----
  const field = `precision highp sampler2DArray;uniform sampler2DArray sheet;uniform vec3 sunDir,skyTop,skyLow,sunTint;uniform float time,dusk;uniform vec4 lamp;uniform vec3 lampC;
    vec3 heaven(vec3 d){float h=max(0.,d.y);return mix(skyLow,skyTop,1.-exp(-h*3.2))*(d.y<0.?mix(1.,.45,min(1.,-d.y*4.)):1.);}`;
  function surface(o = {}) {
    const m = new T.MeshLambertMaterial({ side: o.side ?? T.DoubleSide, ...o.base }); m.customProgramCacheKey = () => "surface" + (o.key || "");
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, U, o.uniforms || {});
      s.vertexShader = "attribute vec4 dye,aux;varying vec4 vDye,vAux;varying vec2 vMap;varying vec3 vWorldN;uniform float padY;varying float vHigh;\n" + (o.vertexHead || "") + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvDye=dye;vAux=vec4(aux.x,aux.yzw/255.);vMap=uv;vHigh=(modelMatrix*vec4(transformed,1.)).y-padY;" + (o.vertex || ""));
      s.fragmentShader = field + "\nvarying vec4 vDye,vAux;varying vec2 vMap;varying float vHigh;\n" + (o.fragmentHead || "") + s.fragmentShader
        .replace("#include <color_fragment>", `float slot=floor(vAux.x+.5),metalPart=vAux.y,ao=vDye.a,away=length(vViewPosition);vec3 tap=texture(sheet,vec3(vMap,slot)).xyz;
          float crisp=1.-smoothstep(60.,190.,away),relief=slot==14.||slot==18.||slot==20.?1.7:slot==3.||slot==7.?.8:1.15;vec3 body=vDye.rgb*vDye.rgb;body*=1.+relief*(tap.z-.6)*1.45*crisp;
          if(slot==7.)body=mix(body,vec3(.10,.065,.04),(1.-smoothstep(.36,.44,tap.z))*.5);${o.paint || ""}
          diffuseColor.rgb=max(body,vec3(0.));float glassy=slot==11.?1.:0.;`)
        .replace("#include <normal_fragment_maps>", `if(away<46.){vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition);vec2 s0=dFdx(vMap),s1=dFdy(vMap);vec3 a1=cross(q1,normal),a0=cross(normal,q0);vec3 P=a1*s0.x+a0*s1.x,Q=a1*s0.y+a0*s1.y;float big=max(dot(P,P),dot(Q,Q)),sc=big==0.?0.:inversesqrt(big);
          vec2 b=(tap.xy*2.-1.)*(1.-smoothstep(18.,46.,away))*(slot==3.||slot==11.?.3:1.);normal=normalize((P*b.x+Q*b.y)*sc*faceDirection+normal);}`)
        .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
          float lit=dot(reflectedLight.directDiffuse,vec3(1.))/max(.004,dot(diffuseColor.rgb,vec3(1.)))*.95;if(lamp.w>0.){vec3 ld=lamp.xyz+vViewPosition;float ll=length(ld)+.001,at=max(0.,1.-ll/lamp.w);reflectedLight.directDiffuse+=diffuseColor.rgb*lampC*at*at*(.25+.75*max(0.,dot(normal,ld/ll)));}vec3 wn=inverseTransformDirection(normal,viewMatrix);float low=vHigh<-1.5||abs(wn.y)>.6?1.:mix(.62,1.,smoothstep(-.1,1.3,vHigh));ao*=low;
          reflectedLight.indirectDiffuse*=ao*(.80+.34*(dot(wn,sunDir)*.5+.5));reflectedLight.directDiffuse*=mix(.55,1.,ao);
          vec3 eye=normalize(vViewPosition),hv=normalize(eye+(viewMatrix*vec4(sunDir,0.)).xyz);float nh=max(0.,dot(normal,hv)),gl=max(metalPart,glassy),fr=.04+.96*pow(1.-max(0.,dot(normal,eye)),5.);
          vec3 tint=mix(vec3(.05),diffuseColor.rgb*1.6,metalPart);float hard=mix(slot==7.||slot==10.?26.:9.,70.,gl);
          reflectedLight.directSpecular+=sunTint*lit*tint*pow(nh,hard)*mix(.35,3.2,gl)*tap.z;
          if(gl>.02){vec3 rd=inverseTransformDirection(reflect(-eye,normal),viewMatrix);reflectedLight.indirectSpecular+=heaven(rd)*ao*mix(tint*metalPart*.75,vec3(fr),glassy);}
          reflectedLight.directDiffuse*=1.-metalPart*.55;`)
        .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance+=vDye.rgb*vDye.rgb*vAux.z*(1.2+dusk*2.5);");
      if (o.fragment) s.fragmentShader = o.fragment(s.fragmentShader);
    }; return m;
  }
  const solidMat = surface(), glassMat = surface({ key: "pane", base: { transparent: true, depthWrite: false }, fragment: f => f.replace("#include <opaque_fragment>", "diffuseColor.a=.16+fr*.75;\n#include <opaque_fragment>") });
  W.prepare("Mixing materials", async () => { const i = new Image(); i.src = sheetPack.src; await i.decode(); const N = 512, n = sheetPack.names.length, c = document.createElement("canvas"); c.width = i.width; c.height = i.height; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(i, 0, 0); const D = new Uint8Array(N * N * 4 * n); for (let k = 0; k < n; k++) D.set(g.getImageData(k % 4 * N, (k >> 2) * N, N, N).data, k * N * N * 4); const a = new T.DataArrayTexture(D, N, N, n); a.wrapS = a.wrapT = T.RepeatWrapping; a.magFilter = T.LinearFilter; a.minFilter = T.LinearMipmapLinearFilter; a.generateMipmaps = true; a.anisotropy = small ? 2 : 6; a.needsUpdate = true; U.sheet.value = a; sheetPack.src = ""; });
  // ---- Sky ----
  const sky = new T.Mesh(new T.SphereGeometry(1, 24, 14), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: U, vertexShader: "varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}", fragmentShader: `varying vec3 d;${field.replace("precision highp sampler2DArray;uniform sampler2DArray sheet;", "")}
    float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}float f2(vec2 p){return n2(p)*.5+n2(p*2.1+7.)*.27+n2(p*4.3-3.)*.15+n2(p*9.1)*.08;}
    void main(){vec3 r=normalize(d);vec3 c=heaven(r);float s=max(0.,dot(r,sunDir));c+=sunTint*(pow(s,900.)*9.+pow(s,24.)*.16+pow(s,5.)*.07);
      if(r.y>.015){vec2 p=r.xz/(r.y+.12)*1.25+time*.004;float a=f2(p),b=f2(p+sunDir.xz*.16);float k=smoothstep(.50,.78,a)*smoothstep(.015,.16,r.y);vec3 cl=mix(skyLow*1.05,sunTint*.62+skyLow*.45,clamp((a-b)*3.4+.62,0.,1.));c=mix(c,cl,k*.85);}
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })); sky.frustumCulled = false; sky.renderOrder = -5; scene.add(sky);
  // ---- Size and pace ----
  // Resolution follows the clock: it gives way first, and comes back when there is time to spare.
  let scale = small ? .85 : 1, width = 1, height = 1; const pace = { ms: 16, detail: small ? .8 : 1, slow: 0, best: 9, wait: 2 };
  function resize() { width = Math.max(1, innerWidth); height = Math.max(1, innerHeight); const dpr = Math.min(devicePixelRatio || 1, 1.25) * Math.min(1, 1500 / width); renderer.setPixelRatio(dpr * scale); renderer.setSize(width, height, false); cam.aspect = width / height; cam.updateProjectionMatrix(); }
  addEventListener("resize", resize); resize();
  function govern(raw) { if (raw > .25 || document.hidden) return; pace.ms = mix(pace.ms, raw * 1000, .04); pace.wait -= raw; if (pace.wait > 0 || W.S.mode === "menu") return; const was = scale; if (pace.ms > 24) { if (scale > .62) scale = Math.max(.6, scale * .92); else pace.detail = Math.max(.45, pace.detail - .08); pace.wait = 1.2; } else if (pace.ms < 18.2) { if (pace.detail < 1) pace.detail = Math.min(1, pace.detail + .05); else if (scale < 1) scale = Math.min(1, scale * 1.05); pace.wait = 3.5; } else pace.wait = 1; if (was !== scale) resize(); }
  // ---- Shadows follow the eye on a texel grid, redrawn on every other frame ----
  const focus = V(), right = V(), up = V(); let lastTick = 0;
  function shade() { const d = U.sunDir.value; cam.getWorldDirection(focus); focus.y = 0; focus.normalize().multiplyScalar(reach * .62).add(cam.position); right.set(d.z, 0, -d.x).normalize(); up.crossVectors(d, right); const q = reach * 2 / size, a = Math.round(focus.dot(right) / q) * q, b = Math.round(focus.dot(up) / q) * q, c = focus.dot(d); focus.set(0, 0, 0).addScaledVector(right, a).addScaledVector(up, b).addScaledVector(d, c); if (W.S.tick - lastTick < (small ? 3 : 2)) return; lastTick = W.S.tick; sun.target.position.copy(focus); sun.position.copy(focus).addScaledVector(d, 130); sun.target.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true; }
  const overlay = []; // {scene, cam, on()} drawn on top with a cleared depth: the hands
  W.frame(90, "light", () => { U.time.value = W.S.t; shade(); });
  // One quick light for muzzle flashes and blasts: the strongest wins and it is gone in a blink.
  const spark = { x: 0, y: 0, z: 0, r: 0, k: 0, end: 0, life: .05 }, lampAt = new T.Vector3(); function flare(x, y, z, r, k, life = .05) { const left = spark.end > W.S.t ? spark.k * (spark.end - W.S.t) / spark.life : 0, d = Math.hypot(x - cam.position.x, y - cam.position.y, z - cam.position.z); if (d > 90 || k / (1 + d * .1) < left) return; Object.assign(spark, { x, y, z, r, k, life, end: W.S.t + life }); }
  W.frame(100, "draw", (dt, t, raw) => { const q = (spark.end - t) / spark.life; if (q > 0) { cam.updateMatrixWorld(); lampAt.set(spark.x, spark.y, spark.z).applyMatrix4(cam.matrixWorldInverse); U.lamp.value.set(lampAt.x, lampAt.y, lampAt.z, spark.r); U.lampC.value.setRGB(1, .62, .28).multiplyScalar(spark.k * q); } else U.lamp.value.w = 0; govern(raw); renderer.info.reset(); renderer.autoClear = true; renderer.render(scene, cam); for (const o of overlay) if (o.on()) { renderer.autoClear = false; renderer.clearDepth(); renderer.render(o.scene, o.cam); } W.S.calls = renderer.info.render.calls; W.S.tris = renderer.info.render.triangles; });
  light("day");
  return { flare, renderer, scene, cam, sun, hemi, U, light, moods, surface, solidMat, glassMat, skyField: field, small, chip, pace, resize, overlay, canvas, get scale() { return scale; } };
})());
