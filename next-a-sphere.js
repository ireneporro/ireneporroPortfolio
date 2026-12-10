/* Agent A · What I do: morph sphere services (01 Design · 02 Code · 03 AI).
   The section is a scroll track; the stage sticks and the active item follows the scroll. One set of
   512 instances morphs between a wire globe (design), voxel cubes (code) and counting glyphs (AI).
   The morphs are scroll-linked and slow: each one spans ~53 vh of (spring-smoothed) scroll, and every instance
   travels on its own window that sweeps across the form like a wave, arcing around the sphere instead of cutting
   through it, so the globe visibly turns into cubes and the cubes into glyphs.
   three.js (0.170.0, jsDelivr) loads only when the section nears the viewport and after the intro;
   the WebGL context is disposed when the section is far, and rendering pauses offscreen.
   Reduced motion: a plain list next to a still sphere; no scroll pinning. */
const root = document.querySelector("[data-ms]");
if (root) init();

function init() {
  const section = root.closest("section") || root;
  const visual = root.querySelector(".ms__visual");
  let canvas = root.querySelector(".ms__canvas");
  const items = [...root.querySelectorAll(".ms__item")];
  const stat = root.querySelector(".ms__stat");
  const THREE_URL = "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js";
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const N = 512;
  const clamp01 = (v) => Math.min(1, Math.max(0, v));

  /* ---------- List: scroll picks the active item; clicking glides to it ---------- */
  let active = 0, onChange = () => {};
  const stats = ["", "", ""];
  function setActive(i) {
    if (i === active) return;
    active = i;
    items.forEach((el, k) => { el.classList.toggle("is-on", k === i); el.querySelector("button").setAttribute("aria-pressed", String(k === i)); });
    stat.classList.add("is-swapping");
    setTimeout(() => { if (stats[active]) stat.innerHTML = stats[active]; stat.classList.remove("is-swapping"); }, 420);
    onChange(i);
  }
  const pinned = () => document.documentElement.classList.contains("motion") && !reduced;
  const range = () => Math.max(1, root.offsetHeight - innerHeight);
  // Scroll map (fraction of the track): hold Design · morph → Code · hold Code · morph → AI · hold AI.
  const SEG = [[0.1, 0.43], [0.57, 0.9]];
  const ZONES = [0, (SEG[0][0] + SEG[0][1]) / 2, (SEG[1][0] + SEG[1][1]) / 2, 1];
  let scrollP = 0;
  function onScroll() {
    if (!pinned()) return;
    const p = clamp01(-root.getBoundingClientRect().top / range());
    scrollP = p;
    const i = p < ZONES[1] ? 0 : p < ZONES[2] ? 1 : 2;
    setActive(i);
    items[active].style.setProperty("--fill", clamp01((p - ZONES[i]) / (ZONES[i + 1] - ZONES[i])).toFixed(3));
    sceneWake();
  }
  let sceneWake = () => {};
  items.forEach((el, i) => el.querySelector("button").addEventListener("click", () => {
    if (!pinned()) { setActive(i); return; }
    const hold = [SEG[0][0] / 2, (SEG[0][1] + SEG[1][0]) / 2, (SEG[1][1] + 1) / 2][i];
    const top = root.getBoundingClientRect().top + scrollY + hold * range();
    scrollTo({ top, behavior: "smooth" });
  }));
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  if (!supportsWebGL()) return;
  root.classList.add("gl");

  /* ---------- Lifetime: create near the viewport (after the intro), dispose when far ---------- */
  let scene = null, loading = false;
  const gate = window.NextAGL ? window.NextAGL.introGone : Promise.resolve();
  gate.then(() => {
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        if (scene || loading) return;
        loading = true;
        import(THREE_URL).then((THREE) => { loading = false; if (!scene) scene = start(THREE); })
          .catch(() => { loading = false; root.classList.remove("gl"); });
      } else if (scene) { scene.destroy(); scene = null; }
    }, { rootMargin: "30% 0px" }).observe(section);
  });

  function supportsWebGL() {
    try { const c = document.createElement("canvas"); return Boolean(c.getContext("webgl2") || c.getContext("webgl")); } catch { return false; }
  }

  /* ---------- Forms ---------- */
  function rng(seed) {
    return () => {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function pack(list) {
    list.sort((a, b) => b.p[1] - a.p[1] || Math.atan2(a.p[2], a.p[0]) - Math.atan2(b.p[2], b.p[0]));
    const out = { p: new Float32Array(N * 3), q: new Float32Array(N * 4), s: new Float32Array(N * 3) };
    for (let i = 0; i < N; i++) {
      const it = list[i] || { ...list[(i * 7) % list.length], s: [0, 0, 0] };
      out.p.set(it.p, i * 3); out.q.set(it.q, i * 4); out.s.set(it.s, i * 3);
    }
    return out;
  }
  function wireForm(THREE) {
    const list = [], X = new THREE.Vector3(1, 0, 0), q = new THREE.Quaternion(), segs = [];
    const MER = 12, MSEG = 20;
    for (let m = 0; m < MER; m++) {
      const lon = (m / MER) * Math.PI * 2;
      for (let k = 0; k < MSEG; k++) {
        const a = -Math.PI / 2 + (k / MSEG) * Math.PI, b = a + Math.PI / MSEG;
        segs.push([[Math.cos(a) * Math.cos(lon), Math.sin(a), Math.cos(a) * Math.sin(lon)], [Math.cos(b) * Math.cos(lon), Math.sin(b), Math.cos(b) * Math.sin(lon)]]);
      }
    }
    const lats = [-70, -50, -30, -10, 10, 30, 50, 70].map((d) => (d * Math.PI) / 180);
    const left = N - segs.length, weight = lats.reduce((s, l) => s + Math.cos(l), 0);
    let used = 0;
    lats.forEach((lat, li) => {
      const n = li === lats.length - 1 ? left - used : Math.round((left * Math.cos(lat)) / weight);
      used += n;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2, b = ((k + 1) / n) * Math.PI * 2, c = Math.cos(lat), y = Math.sin(lat);
        segs.push([[c * Math.cos(a), y, c * Math.sin(a)], [c * Math.cos(b), y, c * Math.sin(b)]]);
      }
    });
    const A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3();
    for (const [a, b] of segs) {
      A.set(...a); B.set(...b);
      D.subVectors(B, A);
      const len = D.length();
      q.setFromUnitVectors(X, D.normalize());
      list.push({ p: [(A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2], q: [q.x, q.y, q.z, q.w], s: [len * 1.04, 0.0085, 0.0085] });
    }
    return { ...pack(list), stat: `<b>design</b> · ${MER} meridians · ${lats.length} parallels · ${segs.length} strokes` };
  }
  function voxelForm() {
    let best = null;
    for (let pitch = 0.13; pitch < 0.3; pitch += 0.005) {
      const key = (i, j, k) => `${i},${j},${k}`, set = new Set(), cells = [];
      const n = Math.ceil(1 / pitch) + 1;
      for (let i = -n; i < n; i++) for (let j = -n; j < n; j++) for (let k = -n; k < n; k++) {
        const x = (i + 0.5) * pitch, y = (j + 0.5) * pitch, z = (k + 0.5) * pitch;
        if (x * x + y * y + z * z <= 1) { set.add(key(i, j, k)); cells.push([i, j, k]); }
      }
      let faces = 0;
      const shell = [];
      for (const [i, j, k] of cells) {
        const open = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].filter(([a, b, c]) => !set.has(key(i + a, j + b, k + c))).length;
        if (open) { shell.push([i, j, k]); faces += open; }
      }
      if (shell.length <= N) { best = { pitch, shell, faces }; break; }
    }
    const s = best.pitch * 0.92;
    const list = best.shell.map(([i, j, k]) => ({ p: [(i + 0.5) * best.pitch, (j + 0.5) * best.pitch, (k + 0.5) * best.pitch], q: [0, 0, 0, 1], s: [s, s, s] }));
    return { ...pack(list), stat: `<b>code</b> · ${best.shell.length} cubes · ${best.faces.toLocaleString("en")} visible faces` };
  }
  function digitForm(THREE) {
    const r = rng(5), list = [], q = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), n = new THREE.Vector3();
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < N; i++) {
      const y = 1 - ((i + 0.5) / N) * 2, rad = Math.sqrt(1 - y * y), a = i * golden;
      const R = 1 + (r() - 0.5) * 0.12;
      n.set(Math.cos(a) * rad, y, Math.sin(a) * rad);
      q.setFromUnitVectors(Z, n);
      const size = 0.075 + r() * r() * 0.11;
      list.push({ p: [n.x * R, n.y * R, n.z * R], q: [q.x, q.y, q.z, q.w], s: [size, size * 1.4, 0.002] });
    }
    return { ...pack(list), stat: `<b>ai</b> · ${N} glyphs · 10 symbols · always counting` };
  }

  /* ---------- Shaders (dark stage: pink strokes, deep-pink cubes, pink glyphs, the counting ones in acid) ---------- */
  const VERT = /* glsl */ `
  attribute vec3 aP0; attribute vec3 aP1; attribute vec4 aQ0; attribute vec4 aQ1;
  attribute vec3 aS0; attribute vec3 aS1; attribute vec3 aW0; attribute vec3 aW1; attribute vec3 aSeed;
  uniform float uProgress; uniform float uTime; uniform float uMotion;
  varying vec3 vN; varying vec3 vLocal; varying vec2 vUv; varying vec3 vW; varying float vFade; varying float vDigit; varying float vCrest; varying float vTone;
  vec3 qrot(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
  void main() {
    float p = smoothstep(aSeed.y, aSeed.y + 0.42, uProgress);
    vec4 q1 = dot(aQ0, aQ1) < 0.0 ? -aQ1 : aQ1;
    vec4 q = normalize(mix(aQ0, q1, p));
    vec3 s = mix(aS0, aS1, p);
    vec3 c = mix(aP0, aP1, p);
    // In flight: a slight lift off the surface and an arc around the vertical axis (no explosion).
    float fly = sin(p * 3.14159);
    c *= 1.0 + fly * (0.05 + aSeed.x * 0.07);
    float ang = fly * (0.35 + aSeed.x * 0.25);
    c.xz = mat2(cos(ang), sin(ang), -sin(ang), cos(ang)) * c.xz;
    s *= 1.0 - fly * 0.18;
    vec3 w = mix(aW0, aW1, p);
    float wave = sin(uTime * 2.2 - c.y * 5.0 + atan(c.z, c.x) * 2.0);
    c += normalize(c + 1e-5) * w.y * uMotion * wave * 0.05;
    vCrest = w.y * smoothstep(0.6, 1.0, wave) * uMotion;
    vec3 world = c + qrot(q, position * s);
    vN = normalize(normalMatrix * qrot(q, normal));
    vLocal = position; vUv = uv; vW = w; vTone = step(0.78, aSeed.x);
    vDigit = mod(aSeed.z + floor(uTime * 2.5 + aSeed.x * 40.0) * step(0.78, aSeed.x) * uMotion, 10.0);
    vec4 mv = modelViewMatrix * vec4(world, 1.0);
    float centreZ = (modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).z;
    vFade = clamp((centreZ - mv.z) / 1.1, 0.0, 1.0);
    gl_Position = projectionMatrix * mv;
  }`;
  const FRAG = /* glsl */ `
  uniform sampler2D uAtlas; uniform vec3 uInk; uniform vec3 uFace; uniform vec3 uGlyph; uniform vec3 uGlyph2; uniform vec3 uGlyph3; uniform vec3 uGlyph4; uniform vec3 uGlyph5; uniform vec3 uBg;
  varying vec3 vN; varying vec3 vLocal; varying vec2 vUv; varying vec3 vW; varying float vFade; varying float vDigit; varying float vCrest; varying float vTone;
  void main() {
    float glyph = texture2D(uAtlas, vec2((floor(vDigit + 0.5) + vUv.x) / 10.0, vUv.y)).a;
    if (mix(1.0, glyph, vW.z) < 0.5) discard;
    float diff = max(dot(vN, normalize(vec3(-0.35, 0.75, 0.6))), 0.0);
    vec3 cube = uFace * (0.45 + 0.75 * diff);
    vec3 e = abs(vLocal) * 2.0;
    float mid = e.x + e.y + e.z - max(e.x, max(e.y, e.z)) - min(e.x, min(e.y, e.z));
    cube = mix(cube, uBg * 0.5 + uFace * 0.2, smoothstep(0.84, 0.94, mid) * 0.8);
    cube = mix(cube, uInk, vCrest * 0.45);
    // Glyphs are pink; the ones that keep counting (about 1 in 5) are acid, so the live digits spark.
    vec3 g = mix(uGlyph3, uGlyph, vTone);
    vec3 col = uInk * vW.x + cube * vW.y + g * vW.z;
    col = mix(col, uBg, vFade * (vW.x * 0.78 + vW.z * 0.7 + vW.y * 0.25));
    gl_FragColor = vec4(col, 1.0);
  }`;

  /* ---------- Scene ---------- */
  function start(THREE) {
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" }); }
    catch { root.classList.remove("gl"); return null; }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);
    const scene3 = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 30);
    const forms = [wireForm(THREE), voxelForm(), digitForm(THREE)];
    forms.forEach((f, i) => { stats[i] = f.stat; });
    stat.innerHTML = stats[active];
    const WEIGHT = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

    const atlas = document.createElement("canvas");
    atlas.width = 640; atlas.height = 90;
    const g = atlas.getContext("2d");
    g.fillStyle = "#000"; g.font = '600 80px ui-monospace, "SF Mono", Menlo, monospace'; g.textAlign = "center"; g.textBaseline = "middle";
    for (let d = 0; d < 10; d++) g.fillText(String(d), d * 64 + 32, 48);
    const atlasTex = new THREE.CanvasTexture(atlas);
    atlasTex.minFilter = THREE.LinearMipmapLinearFilter;

    const geo = new THREE.BoxGeometry(1, 1, 1);
    const r = rng(3);
    const attr = (size, src) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * size), size); if (src) a.array.set(src); return a; };
    const f0 = forms[active];
    const A = { aP0: attr(3, f0.p), aP1: attr(3, f0.p), aQ0: attr(4, f0.q), aQ1: attr(4, f0.q), aS0: attr(3, f0.s), aS1: attr(3, f0.s), aW0: attr(3), aW1: attr(3), aSeed: attr(3) };
    for (let i = 0; i < N; i++) {
      A.aW0.array.set(WEIGHT[active], i * 3); A.aW1.array.set(WEIGHT[active], i * 3);
      A.aSeed.array.set([r(), 0, Math.floor(r() * 10)], i * 3);
    }
    Object.entries(A).forEach(([k, a]) => geo.setAttribute(k, a));
    const col = (hex) => new THREE.Color().setStyle(hex, THREE.LinearSRGBColorSpace);
    const uniforms = {
      uProgress: { value: 1 }, uTime: { value: 0 }, uMotion: { value: reduced ? 0 : 1 }, uAtlas: { value: atlasTex },
      uInk: { value: col("#ec5a8f") }, uFace: { value: col("#b0245c") }, uGlyph: { value: col("#dfff5d") }, uGlyph2: { value: col("#f3ffa8") }, uGlyph3: { value: col("#ec5a8f") }, uGlyph4: { value: col("#d3296b") }, uGlyph5: { value: col("#ffa8c8") }, uBg: { value: col("#0b0b0c") },
    };
    const material = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms });
    const mesh = new THREE.InstancedMesh(geo, material, N);
    mesh.frustumCulled = false;
    const spin = new THREE.Group(), tilt = new THREE.Group();
    spin.add(mesh); tilt.add(spin); scene3.add(tilt);
    tilt.rotation.x = 0.28;

    // Segment k morphs forms[k] → forms[k + 1]; uProgress 0..1 along it. Holding Code is u = 1 of segment 0 or
    // u = 0 of segment 1: both draw the same cubes, so switching buffers there is seamless.
    let seg = -1, time = 0, sp = scrollP, spv = 0, spinOff = 0, spinT = 0;
    const inOut = (t) => 0.5 - 0.5 * Math.cos(Math.PI * clamp01(t));
    function setSegment(k) {
      if (k === seg) return;
      seg = k;
      const from = forms[k], to = forms[k + 1], a = A, sd = a.aSeed.array;
      a.aP0.array.set(from.p); a.aQ0.array.set(from.q); a.aS0.array.set(from.s);
      a.aP1.array.set(to.p); a.aQ1.array.set(to.q); a.aS1.array.set(to.s);
      for (let i = 0; i < N; i++) {
        a.aW0.array.set(WEIGHT[k], i * 3); a.aW1.array.set(WEIGHT[k + 1], i * 3);
        // Wave: a diagonal front sweeps from the upper left to the lower right of the form, with a little
        // per-instance jitter so the edge of the change reads organic, not mechanical.
        const x = from.p[i * 3], y = from.p[i * 3 + 1], z = from.p[i * 3 + 2];
        const front = clamp01((-x * 0.62 + y * 0.55 - z * 0.3 + 1.1) / 2.2);
        sd[i * 3 + 1] = 0.5 * (1 - front) + 0.08 * sd[i * 3];
      }
      Object.values(a).forEach((x) => { x.needsUpdate = true; });
    }
    function progressAt(p) {
      const k = p < (SEG[0][1] + SEG[1][0]) / 2 ? 0 : 1;
      return [k, inOut((p - SEG[k][0]) / (SEG[k][1] - SEG[k][0]))];
    }
    function apply(p) {
      const [k, u] = progressAt(p);
      setSegment(k);
      uniforms.uProgress.value = u;
      return k + u; // 0 … 2 along the whole story
    }
    // Without pinning (reduced motion) the list picks a form and it shows at once.
    onChange = (i) => { if (!pinned()) { apply(i === 0 ? 0 : i === 1 ? SEG[0][1] : 1); render(); } };
    sceneWake = () => wake();

    function resize() {
      const { width, height } = canvas.getBoundingClientRect();
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      const t = Math.tan((camera.fov * Math.PI) / 360);
      camera.position.z = 1.32 / (t * Math.min(1, camera.aspect));
      camera.updateProjectionMatrix();
      render();
    }
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const ptr = { x: 0, y: 0, tx: 0, ty: 0, real: false, last: -1e9 };
    const onMove = (e) => {
      const b = canvas.getBoundingClientRect();
      ptr.tx = Math.max(-1, Math.min(1, ((e.clientX - b.left) / b.width) * 2 - 1));
      ptr.ty = Math.max(-1, Math.min(1, -(((e.clientY - b.top) / b.height) * 2 - 1)));
      if (e.pointerType !== "touch") ptr.real = true;
      ptr.last = performance.now();
    };
    visual.parentElement.addEventListener("pointermove", onMove, { passive: true });

    let raf = 0, last = 0, visible = true, dead = false;
    const render = () => { if (!dead) renderer.render(scene3, camera); };
    function frame(now) {
      raf = 0;
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000) || 0);
      last = now; time += dt;
      uniforms.uTime.value = time;
      if (pinned()) {
        // Critically damped spring on the scroll fraction: the morph never jumps, even on a fast flick.
        const W0 = 5.5;
        spv += (W0 * W0 * (scrollP - sp) - 2 * W0 * spv) * dt; sp += spv * dt;
        const story = apply(sp);
        spinOff += ((story * 0.9) - spinOff) * (1 - Math.exp(-dt * 4)); // the form turns a little as it changes
      }
      if (!ptr.real || performance.now() - ptr.last > 2500) { ptr.tx = Math.sin(time * 0.5) * 0.6; ptr.ty = Math.sin(time * 0.37 + 1) * 0.4; ptr.real = false; }
      const k = 1 - Math.exp(-dt * 3);
      ptr.x += (ptr.tx - ptr.x) * k; ptr.y += (ptr.ty - ptr.y) * k;
      spinT += dt * 0.12;
      spin.rotation.y = spinT + spinOff;
      tilt.rotation.x = 0.28 - ptr.y * 0.32;
      tilt.rotation.y = ptr.x * 0.45;
      tilt.rotation.z = -ptr.x * 0.06;
      render();
      loop();
    }
    const loop = () => { if (!raf && visible && !dead && !document.hidden && !reduced) raf = requestAnimationFrame(frame); };
    function wake() { if (!raf) last = performance.now(); loop(); }
    const onVis = () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else wake(); };
    document.addEventListener("visibilitychange", onVis);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wake(); else { cancelAnimationFrame(raf); raf = 0; } });
    io.observe(root);
    resize();
    sp = scrollP; apply(pinned() ? sp : (active === 0 ? 0 : active === 1 ? SEG[0][1] : 1));
    root.classList.add("gl-ready");
    wake();

    return {
      destroy() {
        dead = true;
        cancelAnimationFrame(raf); raf = 0;
        io.disconnect(); ro.disconnect();
        document.removeEventListener("visibilitychange", onVis);
        visual.parentElement.removeEventListener("pointermove", onMove);
        onChange = () => {}; sceneWake = () => {};
        geo.dispose(); material.dispose(); atlasTex.dispose();
        renderer.dispose(); renderer.forceContextLoss();
        // A lost context cannot be reused: swap in a fresh canvas for next time.
        const fresh = canvas.cloneNode(false);
        canvas.replaceWith(fresh); canvas = fresh;
        root.classList.remove("gl-ready");
      },
    };
  }
}
