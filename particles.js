/* "How I work" particle stage.
   One cloud of points morphs between four shapes, one per step:
   tangled threads -> a system map -> stacked screens -> the IP cat logo.
   three.js loads from a CDN only when the section gets close to the viewport.
   Without WebGL the static logo (.hiw-fallback) stays visible. */

(() => {
const section = document.querySelector(".hiw");
const canvas = section?.querySelector(".hiw-canvas");
const THREE_URL = "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js";

if (section && canvas && supportsWebGL()) {
  section.classList.add("gl");
  const near = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    near.disconnect();
    import(THREE_URL).then(start).catch(() => section.classList.remove("gl"));
  }, { rootMargin: "600px 0px" });
  near.observe(section);
}

function supportsWebGL() {
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

/* ---------- Shapes ---------- */
// Deterministic random so the shapes look the same on every visit.
function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const gauss = (r) => (r() + r() + r() - 1.5) / 1.5;

// Every shape returns { pos: Float32Array(n*3), tone: Float32Array(n) }.
// tone 0 = lilac, 1 = acid.
function threadsShape(n) {
  const r = rng(11), pos = new Float32Array(n * 3), tone = new Float32Array(n);
  const K = 16;
  const curves = Array.from({ length: K }, () => ({
    f: [0.5 + r() * 1.6, 0.5 + r() * 1.6, 0.5 + r() * 1.6],
    p: [r() * 6.28, r() * 6.28, r() * 6.28],
    a: [1.15 + r() * 0.75, 1.0 + r() * 0.7, 0.9 + r() * 0.7],
    acid: r() < 0.22,
  }));
  for (let i = 0; i < n; i++) {
    const c = curves[i % K], t = r() * Math.PI * 2;
    pos[i * 3] = c.a[0] * Math.sin(c.f[0] * t + c.p[0]) + gauss(r) * 0.05;
    pos[i * 3 + 1] = c.a[1] * Math.sin(c.f[1] * t + c.p[1]) + gauss(r) * 0.05;
    pos[i * 3 + 2] = c.a[2] * Math.cos(c.f[2] * t + c.p[2]) + gauss(r) * 0.05;
    tone[i] = c.acid ? 1 : 0;
  }
  return { pos, tone };
}

function systemShape(n) {
  const r = rng(23), pos = new Float32Array(n * 3), tone = new Float32Array(n);
  const nodes = [];
  const cols = 5, rows = 4, layers = [-0.55, 0.55];
  layers.forEach((z, l) => {
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      if (r() < 0.12) continue; // a few gaps so it reads as a map, not a grid
      nodes.push({ x: (x - (cols - 1) / 2) * 0.95, y: (y - (rows - 1) / 2) * 0.95, z, key: `${l}-${x}-${y}` });
    }
  });
  const byKey = Object.fromEntries(nodes.map((nd) => [nd.key, nd]));
  const edges = [];
  nodes.forEach((a) => {
    const [l, x, y] = a.key.split("-").map(Number);
    [[l, x + 1, y], [l, x, y + 1], [1 - l, x, y]].forEach(([L, X, Y], k) => {
      const b = byKey[`${L}-${X}-${Y}`];
      if (b && (k < 2 ? r() < 0.78 : l === 0 && r() < 0.35)) edges.push([a, b]);
    });
  });
  for (let i = 0; i < n; i++) {
    if (i % 4 === 0) {
      const nd = nodes[i % nodes.length], s = 0.075;
      pos[i * 3] = nd.x + gauss(r) * s; pos[i * 3 + 1] = nd.y + gauss(r) * s; pos[i * 3 + 2] = nd.z + gauss(r) * s;
      tone[i] = 1;
    } else {
      const [a, b] = edges[i % edges.length], t = r();
      pos[i * 3] = a.x + (b.x - a.x) * t + gauss(r) * 0.012;
      pos[i * 3 + 1] = a.y + (b.y - a.y) * t + gauss(r) * 0.012;
      pos[i * 3 + 2] = a.z + (b.z - a.z) * t + gauss(r) * 0.012;
      tone[i] = 0;
    }
  }
  return { pos, tone };
}

function screensShape(n) {
  const r = rng(37), pos = new Float32Array(n * 3), tone = new Float32Array(n);
  const W = 2.5, H = 1.65;
  const cards = [
    { x: -0.55, y: 0.5, z: -0.7 },
    { x: 0, y: 0, z: 0 },
    { x: 0.55, y: -0.5, z: 0.7 },
  ];
  // Pieces inside a card, in card-local coords (-W/2..W/2, -H/2..H/2).
  const pieces = [
    { w: 1.0, h: 0.1, x: -0.55, y: 0.55, weight: 1 },   // title
    { w: 1.7, h: 0.05, x: -0.25, y: 0.25, weight: 1 },  // text rows
    { w: 1.4, h: 0.05, x: -0.4, y: 0.08, weight: 1 },
    { w: 1.6, h: 0.05, x: -0.3, y: -0.09, weight: 1 },
    { w: 0.7, h: 0.22, x: 0.6, y: -0.52, weight: 1.2, acid: true }, // button
  ];
  const totalW = pieces.reduce((s, p) => s + p.weight, 0);
  for (let i = 0; i < n; i++) {
    const c = cards[i % 3];
    let x, y, t = 0;
    if (r() < 0.45) {
      // outline
      const per = 2 * (W + H), d = r() * per;
      if (d < W) { x = -W / 2 + d; y = H / 2; }
      else if (d < W + H) { x = W / 2; y = H / 2 - (d - W); }
      else if (d < 2 * W + H) { x = W / 2 - (d - W - H); y = -H / 2; }
      else { x = -W / 2; y = -H / 2 + (d - 2 * W - H); }
    } else {
      let pick = r() * totalW, p = pieces[0];
      for (const piece of pieces) { pick -= piece.weight; if (pick <= 0) { p = piece; break; } }
      x = p.x + (r() - 0.5) * p.w; y = p.y + (r() - 0.5) * p.h;
      if (p.acid && c === cards[2]) t = 1;
    }
    pos[i * 3] = c.x + x; pos[i * 3 + 1] = c.y + y; pos[i * 3 + 2] = c.z + gauss(r) * 0.01;
    tone[i] = t;
  }
  return { pos, tone };
}

// The favicon's cat head, sampled from a canvas: head silhouette + "IP" letters,
// heart and whiskers in front so the logo has depth when it turns.
function logoShape(n) {
  const r = rng(53), pos = new Float32Array(n * 3), tone = new Float32Array(n);
  const S = 256, k = S / 200;
  const draw = (paint) => {
    const c = document.createElement("canvas"); c.width = c.height = S;
    const ctx = c.getContext("2d"); ctx.scale(k, k); ctx.fillStyle = ctx.strokeStyle = "#fff";
    paint(ctx);
    return ctx.getImageData(0, 0, S, S).data;
  };
  const head = draw((ctx) => ctx.fill(new Path2D("M38 64 L44 22 Q46 12 55 17 L86 41 Q100 37 114 41 L145 17 Q154 12 156 22 L162 64 Q176 86 172 113 Q166 162 100 172 Q34 162 28 113 Q24 86 38 64 Z")));
  const marks = draw((ctx) => {
    ctx.save(); ctx.translate(-4, 2);
    ctx.fill(new Path2D("M70 99 a10 10 0 0 1 10 10 v27 a10 10 0 0 1 -20 0 v-27 a10 10 0 0 1 10 -10 Z"));
    ctx.fill(new Path2D("M96 82 Q96 72 106 72 L120 72 Q150 72 150 99 Q150 126 120 126 L116 126 L116 136 Q116 146 106 146 Q96 146 96 136 Z M116 89 L116 109 L120 109 Q130 109 130 99 Q130 89 120 89 Z"), "evenodd");
    ctx.restore();
    ctx.lineWidth = 3.5; ctx.lineCap = "round";
    ctx.stroke(new Path2D("M8 104 L30 108 M10 124 L30 121 M192 104 L170 108 M190 124 L170 121"));
    ctx.save(); ctx.translate(66, 85); ctx.rotate((-8 * Math.PI) / 180); ctx.scale(0.52, 0.52); ctx.translate(-61, -38);
    ctx.fill(new Path2D("M61 60 C38 48 33 30 41 21 C48 14 57 16 61 25 C65 16 74 14 81 21 C89 30 84 48 61 60 Z"));
    ctx.restore();
  });
  const at = (data, x, y) => data[(y * S + x) * 4 + 3] > 128;
  const isEdge = (x, y) => !at(head, x + 3, y) || !at(head, x - 3, y) || !at(head, x, y + 3) || !at(head, x, y - 3);
  const toWorld = (px) => ((px / S) - 0.5) * 4.4;
  let tries = 0;
  for (let i = 0; i < n;) {
    if (++tries > n * 600) return null;
    const x = Math.floor(r() * S), y = Math.floor(r() * S);
    const want = i % 20 < 7 ? "marks" : i % 20 < 13 ? "edge" : "fill";
    let ok = false, z = 0, t = 0;
    if (want === "marks" && at(marks, x, y)) { ok = true; z = 0.42 + gauss(r) * 0.05; t = 1; }
    else if (want === "edge" && at(head, x, y) && !at(marks, x, y) && isEdge(x, y)) { ok = true; z = gauss(r) * 0.2; }
    else if (want === "fill" && at(head, x, y) && !at(marks, x, y) && r() < 0.6) {
      const dx = (x / S) - 0.5, dy = (y / S) - 0.53;
      ok = true; z = (0.36 - (dx * dx + dy * dy) * 2.2) + gauss(r) * 0.12; // a soft dome
    }
    if (!ok) continue;
    pos[i * 3] = toWorld(x + r()); pos[i * 3 + 1] = -toWorld(y + r()) - 0.1; pos[i * 3 + 2] = z;
    tone[i] = t; i++;
  }
  return { pos, tone };
}

function scatterShape(n) {
  const r = rng(71), pos = new Float32Array(n * 3), tone = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const u = r() * 2 - 1, a = r() * Math.PI * 2, rad = 3.2 + r() * 4, s = Math.sqrt(1 - u * u);
    pos[i * 3] = rad * s * Math.cos(a); pos[i * 3 + 1] = rad * u; pos[i * 3 + 2] = rad * s * Math.sin(a);
    tone[i] = r() < 0.2 ? 1 : 0;
  }
  return { pos, tone };
}

/* ---------- Shaders ---------- */
const NOISE = /* glsl */ `
vec4 permute(vec4 x){ return mod(((x*34.0)+1.0)*x, 289.0); }
vec4 taylorInvSqrt(vec4 r){ return 1.79284291400159 - 0.85373472095314 * r; }
float snoise(vec3 v){
  const vec2 C = vec2(1.0/6.0, 1.0/3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + 2.0 * C.xxx;
  vec3 x3 = x0 - 1.0 + 3.0 * C.xxx;
  i = mod(i, 289.0);
  vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 1.0/7.0;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
}`;

const VERTEX = /* glsl */ `
uniform float uProgress;
uniform float uTime;
uniform float uSize;
uniform float uHeight;
uniform vec3 uPointer;
uniform float uPointerForce;
uniform vec3 uLilac;
uniform vec3 uAcid;
attribute vec3 aFrom;
attribute vec3 aTo;
attribute float aToneFrom;
attribute float aToneTo;
attribute float aSize;
attribute float aSeed;
varying vec3 vColor;
varying float vAlpha;
${NOISE}
void main() {
  // Each point starts and lands at its own moment, driven by noise, so the
  // morph flows across the shape instead of happening all at once.
  float n = smoothstep(-1.0, 1.0, mix(snoise(aFrom * 0.35), snoise(aTo * 0.35), uProgress));
  float duration = 0.42;
  float delay = (1.0 - duration) * n;
  float p = smoothstep(delay, delay + duration, uProgress);
  vec3 pos = mix(aFrom, aTo, p);

  float flight = sin(p * 3.14159);

  // Flight path: each point is flung out into a vortex around the vertical axis
  // and pulled back in, so shapes burst apart and re-form instead of sliding.
  float angle = flight * (1.4 + aSeed * 2.2) * (aSeed > 0.5 ? 1.0 : -1.0);
  float ca = cos(angle), sa = sin(angle);
  pos.xz = mat2(ca, -sa, sa, ca) * pos.xz;
  pos.xz *= 1.0 + flight * (0.25 + aSeed * 0.6);
  pos.y += flight * (aSeed - 0.5) * 1.6;

  vec3 drift = vec3(
    snoise(pos * 0.7 + vec3(uTime * 0.07, 0.0, 0.0)),
    snoise(pos * 0.7 + vec3(0.0, uTime * 0.07, 11.0)),
    snoise(pos * 0.7 + vec3(23.0, 0.0, uTime * 0.07))
  );
  pos += drift * (0.025 + flight * 0.35);

  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  // Pointer pushes points away (view space), like a hand through dust.
  vec2 away = mv.xy - uPointer.xy;
  float d = length(away);
  float push = smoothstep(1.1, 0.0, d) * uPointerForce;
  mv.xy += normalize(away + 0.0001) * push * 0.45;

  gl_Position = projectionMatrix * mv;
  gl_PointSize = uSize * aSize * uHeight / -mv.z * (1.0 + flight * 0.9);
  vColor = mix(mix(uLilac, uAcid, mix(aToneFrom, aToneTo, p)), vec3(1.0), flight * 0.55);
  vAlpha = 0.5 + push * 0.4 + flight * 0.25;
}`;

const FRAGMENT = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  a = a * a * vAlpha;
  if (a < 0.01) discard;
  gl_FragColor = vec4(vColor, a);
}`;

/* ---------- Scene ---------- */
function start(THREE) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const small = matchMedia("(max-width: 760px)").matches;
  const N = small ? 6000 : 12000;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: "high-performance" });
  } catch {
    section.classList.remove("gl");
    return;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 60);
  camera.position.set(0, 0, 8.6);

  const shapes = [threadsShape(N), systemShape(N), screensShape(N)];
  shapes.push(logoShape(N) || systemShape(N));
  const scatter = scatterShape(N);

  const sizes = new Float32Array(N);
  const r = rng(97);
  const seeds = new Float32Array(N);
  for (let i = 0; i < N; i++) { sizes[i] = 0.55 + r() * r() * 1.4; seeds[i] = r(); }

  const geometry = new THREE.BufferGeometry();
  const from = new THREE.BufferAttribute(scatter.pos.slice(), 3);
  const to = new THREE.BufferAttribute(shapes[0].pos.slice(), 3);
  const toneFrom = new THREE.BufferAttribute(scatter.tone.slice(), 1);
  const toneTo = new THREE.BufferAttribute(shapes[0].tone.slice(), 1);
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  geometry.setAttribute("aFrom", from);
  geometry.setAttribute("aTo", to);
  geometry.setAttribute("aToneFrom", toneFrom);
  geometry.setAttribute("aToneTo", toneTo);
  geometry.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 12);

  const uniforms = {
    uProgress: { value: 0 },
    uTime: { value: 0 },
    uSize: { value: small ? 0.068 : 0.052 },
    uHeight: { value: 600 },
    uPointer: { value: new THREE.Vector3(99, 99, 0) },
    uPointerForce: { value: 0 },
    uLilac: { value: new THREE.Color("#c9c3ff") },
    uAcid: { value: new THREE.Color("#dfff5d") },
  };
  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const group = new THREE.Group();
  group.add(new THREE.Points(geometry, material));
  scene.add(group);

  // Ambient dust: a sparse, slow layer around the shape for depth.
  const D = small ? 500 : 1500;
  const dustPos = new Float32Array(D * 3);
  const rd = rng(131);
  for (let i = 0; i < D; i++) {
    dustPos[i * 3] = (rd() - 0.5) * 34; dustPos[i * 3 + 1] = (rd() - 0.5) * 20; dustPos[i * 3 + 2] = -6 + rd() * 8;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.ShaderMaterial({
    uniforms: { uTime: uniforms.uTime, uHeight: uniforms.uHeight, uLilac: uniforms.uLilac },
    vertexShader: `uniform float uTime; uniform float uHeight; varying float vA;
      void main() {
        vec3 p = position;
        p.y = mod(p.y + uTime * 0.05 + 10.0, 20.0) - 10.0;
        p.x += sin(uTime * 0.2 + position.y) * 0.15;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = 0.035 * uHeight / -mv.z;
        vA = 0.25 + 0.25 * sin(uTime * 1.3 + position.x * 3.0);
      }`,
    fragmentShader: `uniform vec3 uLilac; varying float vA;
      void main() { float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d); gl_FragColor = vec4(uLilac, a * a * vA); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  dust.frustumCulled = false;
  scene.add(dust);

  /* Size */
  // The canvas covers the whole section (so there is no visible box); the shape is
  // framed on the stage column with a view offset, at the size it had when it
  // lived in a canvas 1.28x the stage.
  const stage = section.querySelector(".hiw-stage");
  const view = { cx: 0, cy: 0, stageW: 1, stageH: 1, worldPerPx: 0.01 };
  const resize = () => {
    const box = canvas.getBoundingClientRect();
    const { width, height } = box;
    if (!width || !height || !stage) return;
    const st = stage.getBoundingClientRect();
    const frameH = st.height * 1.28;
    camera.position.z = 8.6 * (height / frameH);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    view.cx = st.left - box.left + st.width / 2;
    view.cy = st.top - box.top + st.height / 2;
    view.stageW = st.width; view.stageH = st.height;
    camera.setViewOffset(width, height, width / 2 - view.cx, height / 2 - view.cy, width, height);
    camera.updateProjectionMatrix();
    view.worldPerPx = (2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.z) / height;
    uniforms.uHeight.value = height * renderer.getPixelRatio();
    if (reduced) render();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  if (stage) ro.observe(stage);
  resize();

  /* Morphing */
  let active = 0;
  let morph = null; // { t0, duration }
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  function morphTo(index, duration = 3600) {
    if (index < 0) return;
    // If a morph is mid-flight, start the next one from roughly where points are now.
    const p = uniforms.uProgress.value;
    const a = from.array, b = to.array, ta = toneFrom.array, tb = toneTo.array;
    for (let i = 0; i < a.length; i++) a[i] = a[i] + (b[i] - a[i]) * p;
    for (let i = 0; i < ta.length; i++) ta[i] = ta[i] + (tb[i] - ta[i]) * p;
    b.set(shapes[index].pos);
    tb.set(shapes[index].tone);
    from.needsUpdate = to.needsUpdate = toneFrom.needsUpdate = toneTo.needsUpdate = true;
    uniforms.uProgress.value = 0;
    active = index;
    if (reduced) { uniforms.uProgress.value = 1; render(); return; }
    morph = { t0: performance.now(), duration };
  }

  /* Caption under the stage */
  const items = [...section.querySelectorAll(".hiw-item")];
  const dots = [...section.querySelectorAll(".hiw-caption-dots i")];
  const caption = section.querySelector(".hiw-caption-text");
  function setCaption(index) {
    if (index < 0) return;
    dots.forEach((dot, i) => dot.classList.toggle("on", i === index));
    caption.classList.add("is-swapping");
    setTimeout(() => {
      caption.textContent = items[index]?.dataset.caption || "";
      caption.classList.remove("is-swapping");
    }, 280);
  }

  section.addEventListener("accordion:change", (event) => {
    const index = event.detail.index;
    setCaption(index);
    if (started) morphTo(index);
    else active = Math.max(index, 0);
  });

  /* Pointer: subtle tilt of the whole cloud + points pushed away under the cursor */
  const pointer = { x: 0, y: 0, tx: 0, ty: 0, wx: 99, wy: 99, sx: 99, sy: 99, inside: false };
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (fine && !reduced) {
    section.addEventListener("pointermove", (event) => {
      const box = canvas.getBoundingClientRect();
      const px = event.clientX - box.left - view.cx;
      const py = event.clientY - box.top - view.cy;
      const x = px / (view.stageW * 0.64);
      const y = -py / (view.stageH * 0.64);
      pointer.wx = px * view.worldPerPx;
      pointer.wy = -py * view.worldPerPx;
      pointer.inside = Math.abs(x) < 0.8 && Math.abs(y) < 0.8;
      pointer.tx = Math.max(-1, Math.min(1, x));
      pointer.ty = Math.max(-1, Math.min(1, y));
    });
    section.addEventListener("pointerleave", () => { pointer.inside = false; pointer.tx = pointer.ty = 0; });
  }

  /* Loop: runs only while the section is on screen */
  let visible = false, started = false, raf = 0, last = performance.now(), time = 0;
  function render() { renderer.render(scene, camera); }
  function frame(now) {
    raf = 0;
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    time += dt;
    uniforms.uTime.value = time;

    let spin = 0;
    if (morph) {
      const t = Math.min((now - morph.t0) / morph.duration, 1);
      uniforms.uProgress.value = ease(t);
      spin = ease(t) * Math.PI * 2; // one full turn while the shape re-forms
      if (t === 1) { morph = null; spin = 0; }
    }

    pointer.x += (pointer.tx - pointer.x) * 0.06;
    pointer.y += (pointer.ty - pointer.y) * 0.06;
    group.rotation.y = Math.sin(time * 0.16) * 0.38 + pointer.x * 0.3 + spin;
    dust.rotation.y = pointer.x * 0.12; dust.rotation.x = -pointer.y * 0.08;
    group.rotation.x = Math.sin(time * 0.11) * 0.07 - pointer.y * 0.2;

    pointer.sx += (pointer.wx - pointer.sx) * 0.1;
    pointer.sy += (pointer.wy - pointer.sy) * 0.1;
    uniforms.uPointer.value.set(pointer.sx, pointer.sy, 0);
    const force = pointer.inside ? 1 : 0;
    uniforms.uPointerForce.value += (force - uniforms.uPointerForce.value) * 0.08;

    render();
    if (visible && !document.hidden) raf = requestAnimationFrame(frame);
  }
  const play = () => { if (!raf && !reduced) { last = performance.now(); raf = requestAnimationFrame(frame); } };

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && !started) {
      started = true;
      section.classList.add("gl-ready");
      const open = items.findIndex((item) => item.classList.contains("is-open"));
      active = open < 0 ? 0 : open;
      to.array.set(shapes[active].pos); toneTo.array.set(shapes[active].tone);
      to.needsUpdate = toneTo.needsUpdate = true;
      if (reduced) { uniforms.uProgress.value = 1; render(); }
      else morph = { t0: performance.now(), duration: 5000 }; // particles fly in from far away
    }
    if (visible) play();
  }, { threshold: 0.2 }).observe(section);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && visible) play(); });
}

/* ---------- Intro: on every load the particles fly in and
   form the IP cat, the counter runs to 100, then they burst toward the camera
   and the page opens. The cursor tilts the cat and pushes particles away. ---------- */
function runIntro() {
  const html = document.documentElement;
  const overlay = document.querySelector(".intro-screen");
  if (!overlay || !html.classList.contains("intro")) return;
  const introCanvas = overlay.querySelector(".intro-canvas");
  const counter = overlay.querySelector(".intro-count");
  let finished = false, leaving = false, raf = 0, renderer = null;

  const finish = () => {
    if (finished) return;
    finished = true;
    overlay.classList.add("is-leaving");
    html.classList.remove("intro");
    document.dispatchEvent(new Event("intro:done"));
    setTimeout(() => { cancelAnimationFrame(raf); renderer?.dispose(); overlay.remove(); }, 1000);
  };
  // If three.js is slow or missing, don't hold the page hostage.
  const bail = setTimeout(finish, 3000);
  if (!supportsWebGL()) { finish(); return; }

  import(THREE_URL).then((THREE) => {
    clearTimeout(bail);
    if (finished) return;
    const small = matchMedia("(max-width: 760px)").matches;
    const N = small ? 6000 : 11000;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: introCanvas, alpha: true, antialias: false, powerPreference: "high-performance" });
    } catch { finish(); return; }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    renderer.setClearColor(0x000000, 0);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 80);

    const logo = logoShape(N) || systemShape(N);
    const scatter = scatterShape(N);
    const burst = new Float32Array(N * 3);
    const rb = rng(211);
    for (let i = 0; i < N; i++) {
      const x = logo.pos[i * 3], y = logo.pos[i * 3 + 1];
      const k = 2.2 + rb() * 3;
      burst[i * 3] = x * k + (rb() - 0.5) * 4;
      burst[i * 3 + 1] = y * k + (rb() - 0.5) * 4;
      burst[i * 3 + 2] = 6 + rb() * 10; // past the camera
    }
    const sizes = new Float32Array(N), seeds = new Float32Array(N);
    const r = rng(97);
    for (let i = 0; i < N; i++) { sizes[i] = 0.55 + r() * r() * 1.4; seeds[i] = r(); }

    const geo = new THREE.BufferGeometry();
    const from = new THREE.BufferAttribute(scatter.pos.slice(), 3);
    const to = new THREE.BufferAttribute(logo.pos.slice(), 3);
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    geo.setAttribute("aFrom", from);
    geo.setAttribute("aTo", to);
    geo.setAttribute("aToneFrom", new THREE.BufferAttribute(scatter.tone.slice(), 1));
    geo.setAttribute("aToneTo", new THREE.BufferAttribute(logo.tone.slice(), 1));
    geo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 30);

    const uniforms = {
      uProgress: { value: 0 }, uTime: { value: 0 }, uSize: { value: small ? 0.07 : 0.056 }, uHeight: { value: 600 },
      uPointer: { value: new THREE.Vector3(99, 99, 0) }, uPointerForce: { value: 0 },
      uLilac: { value: new THREE.Color("#c9c3ff") }, uAcid: { value: new THREE.Color("#dfff5d") },
    };
    const material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const group = new THREE.Group();
    group.add(new THREE.Points(geo, material));
    scene.add(group);

    let baseZ = 13, worldPerPx = 0.01;
    const resize = () => {
      const w = innerWidth, h = innerHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      const t = Math.tan((camera.fov * Math.PI) / 360);
      // Logo about 44% of the viewport height, never wider than 80% of it.
      baseZ = Math.max(3.6 / (2 * t * 0.44), 3.4 / (2 * t * camera.aspect * 0.8));
      camera.position.z = baseZ;
      camera.updateProjectionMatrix();
      worldPerPx = (2 * t * baseZ) / h;
      uniforms.uHeight.value = h * renderer.getPixelRatio();
    };
    resize();
    addEventListener("resize", resize);

    const pointer = { tx: 0, ty: 0, x: 0, y: 0, wx: 99, wy: 99, sx: 99, sy: 99, on: false };
    overlay.addEventListener("pointermove", (e) => {
      const dx = e.clientX - innerWidth / 2, dy = e.clientY - innerHeight / 2;
      pointer.tx = Math.max(-1, Math.min(1, dx / (innerWidth / 2)));
      pointer.ty = Math.max(-1, Math.min(1, -dy / (innerHeight / 2)));
      pointer.wx = dx * worldPerPx; pointer.wy = -dy * worldPerPx; pointer.on = true;
    });
    overlay.addEventListener("pointerleave", () => { pointer.on = false; pointer.tx = pointer.ty = 0; });

    const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const FORM = 4600, HOLD = 250, LEAVE = 1700;
    const t0 = performance.now();
    let leaveAt = 0;
    const leave = () => {
      if (leaving) return;
      leaving = true;
      leaveAt = performance.now();
      // Re-target: from wherever the points are toward the burst past the camera.
      const p = uniforms.uProgress.value, a = from.array, b = to.array;
      for (let i = 0; i < a.length; i++) a[i] = a[i] + (b[i] - a[i]) * p;
      b.set(burst);
      geo.attributes.aToneFrom.array.set(logo.tone); geo.attributes.aToneTo.array.set(logo.tone);
      from.needsUpdate = to.needsUpdate = geo.attributes.aToneFrom.needsUpdate = geo.attributes.aToneTo.needsUpdate = true;
      uniforms.uProgress.value = 0;
      setTimeout(finish, LEAVE * 0.4);
    };
    overlay.addEventListener("click", leave);
    addEventListener("keydown", (e) => { if (e.key === "Escape" || e.key === "Enter" || e.key === " ") leave(); }, { once: true });

    let last = t0, time = 0;
    const frame = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05); last = now; time += dt;
      uniforms.uTime.value = time;
      let spin = 0;
      if (!leaving) {
        const t = Math.min((now - t0) / FORM, 1);
        uniforms.uProgress.value = ease(t);
        spin = (1 - ease(t)) * Math.PI * 1.5;
        // Counter eases out and lands on 100 exactly when the cat is formed, so it never sits at 100.
        counter.innerHTML = `${Math.floor((1 - Math.pow(1 - t, 2)) * 99 + (t >= 1 ? 1 : 0))}<span>%</span>`;
        if (now - t0 > FORM + HOLD) leave();
      } else {
        const t = Math.min((now - leaveAt) / LEAVE, 1);
        uniforms.uProgress.value = t * t;
        camera.position.z = baseZ - t * t * baseZ * 0.35;
        counter.innerHTML = "100<span>%</span>";
      }
      pointer.x += (pointer.tx - pointer.x) * 0.06;
      pointer.y += (pointer.ty - pointer.y) * 0.06;
      group.rotation.y = pointer.x * 0.5 + Math.sin(time * 0.5) * 0.08 + spin;
      group.rotation.x = -pointer.y * 0.3;
      pointer.sx += (pointer.wx - pointer.sx) * 0.12; pointer.sy += (pointer.wy - pointer.sy) * 0.12;
      uniforms.uPointer.value.set(pointer.sx, pointer.sy, 0);
      uniforms.uPointerForce.value += ((pointer.on && !leaving ? 1 : 0) - uniforms.uPointerForce.value) * 0.08;
      renderer.render(scene, camera);
      if (!finished || overlay.isConnected) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  }).catch(finish);
}
runIntro();
})();
