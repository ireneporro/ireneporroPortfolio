/* Process (agent B).
   1. Observer eye voxels: an eye looks at the pointer; scrolling dives into its pupil, into a lit room whose
      objects break into cubes and settle on a grid. Captions are the four steps. three.js loads from jsDelivr
      only when the section gets close, and the loop runs only while the track is on screen.
   2. Horizontal pinned panels with the full content of each step.
   3. One abstract symbol per step that assembles itself from dots, hairlines and tiles as its card becomes active. */

/* ---------------------------------------------------------------- 1. Observer eye */
(() => {
  const root = document.querySelector("[data-ov]");
  if (!root) return;
  const stage = root.querySelector(".nb-ov__stage");
  const THREE_URL = "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js";
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Reduced motion keeps the four lines (no scroll story) and shows one still, open eye with the full iris detail,
  // rendered once with the same shader and then kept as an image (the context is released right away).
  const stillOnly = reduced && supportsWebGL();
  if (!stillOnly && (reduced || !supportsWebGL())) return;
  function renderStillEye() {
    const fb = root.querySelector(".nb-ov__fallback svg");
    if (!fb) return;
    const r = fb.getBoundingClientRect(), w = Math.round(r.width) || 480, h = Math.round(r.height) || 240, dpr = Math.min(2, devicePixelRatio || 1);
    const cv = document.createElement("canvas"); cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    const gl = cv.getContext("webgl", { preserveDrawingBuffer: true, alpha: true, premultipliedAlpha: false });
    if (!gl) return;
    const sh = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); return o; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, "attribute vec3 position;\n" + EYE_VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, EYE_FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "position"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 0, 0);
    const U = (n) => gl.getUniformLocation(prog, n);
    const S = Math.min(w * 0.47, h * 0.95) * dpr;
    gl.uniform2f(U("uCenter"), cv.width / 2, cv.height / 2); gl.uniform1f(U("uScale"), S);
    gl.uniform2f(U("uLook"), 0.05, 0.02); gl.uniform1f(U("uPupil"), 0.1); gl.uniform1f(U("uOpen"), 1); gl.uniform1f(U("uZoom"), 1);
    gl.uniform1f(U("uWindow"), 0); gl.uniform1f(U("uHighlight"), 1); gl.uniform1f(U("uTime"), 2); gl.uniform2f(U("uLight"), 0.3, 0.2);
    [["uIris", "--ov-iris", "#2c2c31"], ["uIris2", "--ov-iris-2", "#b9b9be"], ["uSclera", "--ov-sclera", "#c9c9cc"], ["uSkin", "--ov-skin", "#0d0c11"], ["uGlint", "--ov-glint", "#a891f2"], ["uLime", "--ov-lime", "#d4f53c"]]
      .forEach(([u, t, f]) => gl.uniform3fv(U(u), rgb(token(t, f))));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const img = new Image(w, h);
    img.alt = ""; img.className = "nb-ov__still"; img.src = cv.toDataURL("image/png");
    fb.replaceWith(img);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  }

  if (!stillOnly) root.classList.add("gl");
  // One WebGL context, alive only while the track is within ~1 screen: built when it comes near,
  // disposed (context released) when it is far, so the page never holds more than a couple at once.
  let THREE = null, inst = null, near = false, loading = null;
  const ensure = () => {
    if (inst || !near) return;
    loading = loading || import(THREE_URL).then((m) => { THREE = m; });
    loading.then(() => { if (!inst && near) inst = build(THREE); }).catch(() => root.classList.remove("gl", "ready"));
  };
  const gate = window.NextAGL?.introGone || Promise.resolve();
  if (!stillOnly) gate.then(() => new IntersectionObserver(([e]) => {
    near = e.isIntersecting;
    if (near) ensure();
    else if (inst) { inst.destroy(); inst = null; }
  }, { rootMargin: "110% 0px" }).observe(root));

  function supportsWebGL() {
    try {
      const c = document.createElement("canvas");
      return Boolean(c.getContext("webgl2") || c.getContext("webgl"));
    } catch { return false; }
  }

  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => t * t * (3 - 2 * t);
  const inOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const io2 = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  function rng(seed) {
    return () => {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const css = getComputedStyle(document.documentElement);
  const token = (name, fallback) => css.getPropertyValue(name).trim() || fallback;
  const rgb = (hex) => { const h = hex.replace("#", ""); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255); };

  /* Scroll map: long, eased moves with holds between them, so each beat ends before the next one starts.
     0–.08 the eye looks · .08–.20 the dive toward the pupil · .20–.32 inside it, tangled requirements untangle into a
     clean flow · .32–.44 through the pupil into the room ·
     .42–.48 the room holds · .48–.97 the objects break
     into cubes, drift and settle on the grid · then everything dims as the panels take over. */
  const ZOOM = [0.08, 0.42];
  const VOX = [0.48, 0.97];
  // The dive pauses with the pupil filling most of the screen (.20–.32) while the story plays inside it.
  const HOLD = 0.7;
  const zoomAt = (p) => p < 0.2 ? HOLD * inOut(clamp01((p - ZOOM[0]) / 0.12)) : p < 0.32 ? HOLD : HOLD + (1 - HOLD) * inOut(clamp01((p - 0.32) / (ZOOM[1] + 0.02 - 0.32)));
  const stateAt = (p) => ({ zoom: zoomAt(p), vox: clamp01((p - VOX[0]) / (VOX[1] - VOX[0])) });
  // The eye is the framing step, so only its caption plays here; the cubes are a short wordless bridge into the
  // panels, which tell the four steps in full (each step is told once).
  const captionAt = (p) => (p < 0.36 ? 0 : -1); // leaves as the pupil opens onto the room
  /* Scroll → story. The eye keeps its full pace (first 72% of the track); the room and the cubes, now a short
     bridge, take the last 28%. The story constants above stay in their original units. */
  const EYE_SHARE = 0.72;
  const storyAt = (raw) => (raw < EYE_SHARE ? raw * (VOX[0] / EYE_SHARE) : VOX[0] + (raw - EYE_SHARE) / (1 - EYE_SHARE) * (1 - VOX[0]));
  const outCubic = (t) => 1 - Math.pow(1 - t, 3);

  const EYE_VERT = `void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`;
  const EYE_FRAG = `
precision highp float;
uniform vec2 uCenter; uniform float uScale; uniform vec2 uLook; uniform float uPupil; uniform float uOpen;
uniform float uZoom; uniform float uWindow; uniform float uHighlight; uniform float uTime; uniform vec2 uLight;
uniform vec3 uIris, uIris2, uSclera, uSkin, uGlint, uLime;
float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float grain(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec2 q = (gl_FragCoord.xy - uCenter) / uScale;
  q = uLook + (q - uLook) / uZoom;
  float px = 1.25 / (uScale * uZoom);
  float ax = abs(q.x), cx = clamp(q.x, -1.0, 1.0);
  float w = max(0.0, 1.0 - cx * cx);
  float bot = -0.33 * pow(w, 0.85) * (1.0 - 0.08 * q.x);
  float topOpen = 0.41 * pow(w, 0.72) * (1.0 + 0.09 * q.x);
  float top = mix(bot + 0.002, topOpen, uOpen);
  float dTop = top - q.y, dBot = q.y - bot;
  float inEye = smoothstep(0.0, px, dTop) * smoothstep(0.0, px, dBot) * (1.0 - smoothstep(1.0 - px, 1.0, ax));
  vec2 b = q * vec2(0.9, 1.7);
  float ball = clamp(1.0 - dot(b, b) * 0.5, 0.0, 1.0);
  vec3 col = uSclera * (0.3 + 0.62 * ball * ball) * (0.96 + 0.04 * noise(vec3(q * 30.0, 2.0)));
  vec2 d = q - uLook;
  float L = length(uLook);
  vec2 dir = L > 1e-4 ? uLook / L : vec2(1.0, 0.0);
  d += dir * dot(d, dir) * L * 0.85;
  float R = 0.33;
  float rL = length(d) / R;                                   // limbus (cornea edge) coordinates
  vec2 di = d + uLook * 0.05;                                 // the iris sits behind the cornea: a touch of parallax
  float rn = length(di) / R;
  float th = atan(di.y, di.x);
  vec2 a = vec2(cos(th), sin(th));
  float pn = uPupil / R * (1.0 + (noise(vec3(a * 6.0, uTime * 0.3)) - 0.5) * 0.02);
  float fib = noise(vec3(a * 24.0, rn * 2.0)) * 0.5 + noise(vec3(a * 62.0, rn * 4.0 + 7.0)) * 0.32 + noise(vec3(a * 150.0, rn * 7.0 + 3.0)) * 0.18;
  // Radial fibres: fine streaks that wander a little, strongest between the collarette and the limbus.
  float streak = 0.5 + 0.5 * sin(th * 118.0 + noise(vec3(a * 7.0, rn * 2.5)) * 10.0);
  streak = pow(streak, 2.2) * smoothstep(pn * 1.15, pn * 1.7, rn) * (1.0 - smoothstep(0.86, 0.98, rn));
  fib = fib * (0.82 + 0.42 * streak);
  float crypt = smoothstep(0.6, 0.82, noise(vec3(a * 7.0, rn * 4.0 + 11.0)));
  float collar = smoothstep(pn * 2.1, pn * 1.3, rn + (noise(vec3(a * 11.0, 4.0)) - 0.5) * 0.18);
  vec3 iris = mix(uIris, uIris2, collar);
  iris *= 0.55 + 0.72 * fib;
  iris *= 1.0 - crypt * 0.4;
  // The collarette: a fine, wavy ring a little way out from the pupil.
  float collRing = exp(-pow((rn - pn * 2.1 - (noise(vec3(a * 5.0, 1.0)) - 0.5) * 0.06) / 0.022, 2.0));
  iris += uIris2 * 0.1 * collRing;
  // A darker limbal ring where the iris meets the white.
  iris *= mix(1.0, 0.12, smoothstep(0.76, 1.0, rL));
  iris += uGlint * 0.1 * smoothstep(0.62, 0.86, rn) * (1.0 - smoothstep(0.88, 0.98, rn));
  // The one touch of acid lime: a thin ring around the pupil and a few flecks catching the light (iris only).
  float limeRing = exp(-pow((rn - pn * 1.55) / 0.035, 2.0));
  float flecks = smoothstep(0.78, 0.93, noise(vec3(a * 34.0, rn * 9.0 + 5.0))) * smoothstep(pn * 1.4, pn * 2.2, rn) * (1.0 - smoothstep(0.62, 0.8, rn));
  iris += uLime * (limeRing * 0.32 + flecks * 0.42) * (0.55 + 0.45 * fib) * (0.35 + 0.65 * uHighlight);   // quieter up close
  iris *= mix(1.0, 0.5, smoothstep(pn * 1.4, pn, rL));
  float pe = mix(px / R, 0.45 * pn, uWindow);                 // the opening edge softens as the pupil opens
  float pupil = 1.0 - smoothstep(pn - pe, pn + pe * 0.25, rL);
  iris = mix(iris, vec3(0.0), pupil);
  float irisMask = 1.0 - smoothstep(0.975, 1.0 + 1.5 * px / R, rL);
  col = mix(col, iris, irisMask);
  col *= mix(0.1, 1.0, smoothstep(0.0, 0.17, dTop)) * mix(0.4, 1.0, smoothstep(0.0, 0.07, dBot));
  col *= mix(1.0, 0.55, smoothstep(0.72, 1.0, ax));
  // The cornea is wet: the window highlight and a broad soft reflection slide with the light (the pointer).
  vec2 hc = uLook * 0.78 - uLight * vec2(0.05, -0.03);
  float corn = 1.0 - smoothstep(1.0, 1.12, rL);
  float win = smoothstep(0.07, 0.035, length((q - hc - vec2(-0.1, 0.105)) * vec2(1.0, 1.4)));
  float dot1 = smoothstep(0.02, 0.011, length(q - hc - vec2(0.085, 0.07)));
  float band = smoothstep(0.34, 0.0, length((q - hc - vec2(-0.03, 0.15)) * vec2(0.8, 2.6))) * corn;
  float sheen = smoothstep(1.2, 0.0, rL) * 0.06;
  col += (win * 0.42 * corn + band * 0.07 + sheen) * uHighlight * smoothstep(0.0, 0.05, dTop);
  col += mix(vec3(1.0), uGlint, 0.55) * dot1 * 0.85 * uHighlight * smoothstep(0.0, 0.05, dTop);
  col += 0.08 * exp(-pow(dBot / 0.012, 2.0)) * w;                      // moist lower rim
  col += 0.045 * exp(-pow((dTop - 0.01) / 0.007, 2.0)) * w * uOpen;      // a wet line just under the upper lid
  float dOut = max(-dTop, -dBot);
  vec3 skin = uSkin * (0.55 + 0.6 * exp(-max(dOut, 0.0) * 5.0));
  float edge = step(ax, 1.0);
  float rimT = exp(-pow((dTop + 0.016) / 0.0055, 2.0)) * edge;
  float rimB = exp(-pow((dBot + 0.014) / 0.005, 2.0)) * edge;
  float crease = exp(-pow((q.y - topOpen * 1.32 - 0.06 * w) / 0.014, 2.0)) * w * uOpen;
  vec3 outside = skin + uGlint * rimT * 0.42 + vec3(0.42) * rimB * 0.22 + vec3(0.22) * crease * 0.1;
  vec3 c = mix(outside, col, inEye);
  c += (grain(gl_FragCoord.xy + fract(uTime) * 91.0) - 0.5) * 0.022;
  float alpha = 1.0 - pupil * irisMask * inEye * uWindow;
  alpha *= 1.0 - smoothstep(0.55, 1.0, uWindow) * (1.0 - pupil * irisMask * inEye);   // the iris fades away last
  gl_FragColor = vec4(c, alpha);
}`;

  if (stillOnly) { renderStillEye(); return; }

  function build(THREE) {
    // A fresh canvas every time: a canvas whose context was released cannot give a new one.
    const old = root.querySelector(".nb-ov__canvas");
    const canvas = old.cloneNode(false);
    old.replaceWith(canvas);
    const ac = new AbortController(), sig = { signal: ac.signal };
    let renderer, dead = false;
    const small = innerWidth < 700;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: !small, powerPreference: "high-performance" });
    } catch { root.classList.remove("gl"); return null; }
    renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 2));
    renderer.autoClear = false;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.localClippingEnabled = true;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.92;

    const bg = new THREE.Color(token("--nb-bg", "#0d0c11"));
    const scene = new THREE.Scene();
    scene.background = bg;
    scene.fog = new THREE.Fog(bg, 9, 22);
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 60);

    scene.add(new THREE.HemisphereLight(0xffffff, 0x000000, 0.2));
    // The one colour in the room: a faint violet rim from behind, left.
    const rim = new THREE.DirectionalLight(token("--ov-glint", "#a891f2"), 0.3);
    rim.position.set(-5, 4, -6);
    scene.add(rim);
    // A soft white key keeps the room readable wherever the pointer's spot is.
    const key = new THREE.DirectionalLight(0xffffff, 0.45);
    key.position.set(2.5, 7, 6);
    scene.add(key);
    const spot = new THREE.SpotLight(token("--ov-light", "#f1f1f3"), 70, 0, 0.5, 0.75, 1.35);
    spot.castShadow = true;
    spot.shadow.mapSize.set(small ? 512 : 1024, small ? 512 : 1024);
    spot.shadow.bias = -0.0004;
    spot.shadow.normalBias = 0.04;
    spot.shadow.camera.near = 1; spot.shadow.camera.far = 22;
    scene.add(spot, spot.target);

    // Room: a floor with a faint grid (one line every 4 cubes) and a back wall.
    const P = 0.2;
    const roomColor = token("--ov-room", "#1b1b1e");
    const gridCanvas = document.createElement("canvas");
    gridCanvas.width = gridCanvas.height = 128;
    const g = gridCanvas.getContext("2d");
    g.fillStyle = "#8a8a8e"; g.fillRect(0, 0, 128, 128);
    g.fillStyle = "#b4b4b8"; g.fillRect(0, 0, 128, 2); g.fillRect(0, 0, 2, 128);
    const gridTex = new THREE.CanvasTexture(gridCanvas);
    gridTex.colorSpace = THREE.SRGBColorSpace;
    gridTex.wrapS = gridTex.wrapT = THREE.RepeatWrapping;
    gridTex.repeat.set(40, 40);
    gridTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(32, 32), new THREE.MeshStandardMaterial({ color: roomColor, map: gridTex, roughness: 0.92 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 16), new THREE.MeshStandardMaterial({ color: roomColor, roughness: 1 }));
    wall.position.set(0, 8, -3.6);
    wall.receiveShadow = true;
    scene.add(floor, wall);

    // Objects. The clipping plane is the scan line: above it the solid is gone and cubes have taken over.
    const scan = new THREE.Plane(new THREE.Vector3(0, -1, 0), 99);
    const solidMat = new THREE.MeshStandardMaterial({ color: token("--ov-solid", "#d6d6d9"), roughness: 0.55, clippingPlanes: [scan], clipShadows: true });
    const box = (x, y, z) => (p) => Math.abs(p.x) < x && Math.abs(p.y) < y && Math.abs(p.z) < z;
    const solids = [
      { geo: new THREE.SphereGeometry(0.95, small ? 48 : 72, small ? 32 : 48), pos: [0.5, 0.95, 0.15], rot: [0, 0, 0], inside: (p) => p.lengthSq() < 0.95 * 0.95 },
      { geo: new THREE.TorusGeometry(0.6, 0.24, 36, 96), pos: [-1.5, 1.75, -0.7], rot: [0.95, 0.45, 0.2],
        inside: (p) => { const k = Math.hypot(p.x, p.y) - 0.6; return k * k + p.z * p.z < 0.24 * 0.24; } },
      { geo: new THREE.BoxGeometry(0.72, 2.1, 0.72), pos: [2.35, 1.05, -1.4], rot: [0, 0.55, 0], inside: box(0.36, 1.05, 0.36) },
      { geo: new THREE.BoxGeometry(0.8, 0.8, 0.8), pos: [-1.85, 0.4, 0.8], rot: [0, -0.6, 0], inside: box(0.4, 0.4, 0.4) },
    ].map((s) => {
      const mesh = new THREE.Mesh(s.geo, solidMat);
      mesh.position.set(...s.pos); mesh.rotation.set(...s.rot);
      mesh.castShadow = mesh.receiveShadow = true;
      scene.add(mesh);
      mesh.updateMatrixWorld();
      return { ...s, mesh };
    });

    // Voxelize every solid on one world lattice (pitch P).
    const base = [], owner = [];
    const inv = new THREE.Matrix4(), v3 = new THREE.Vector3(), bb = new THREE.Box3();
    solids.forEach((s, k) => {
      inv.copy(s.mesh.matrixWorld).invert();
      bb.setFromObject(s.mesh);
      for (let x = Math.floor(bb.min.x / P) * P + P / 2; x < bb.max.x; x += P)
        for (let y = Math.floor(bb.min.y / P) * P + P / 2; y < bb.max.y; y += P)
          for (let z = Math.floor(bb.min.z / P) * P + P / 2; z < bb.max.z; z += P) {
            if (s.inside(v3.set(x, y, z).applyMatrix4(inv))) { base.push([x, y, z]); owner.push(k); }
          }
    });
    const N = base.length;
    const r = rng(7);
    const drift = base.map((b, i) => {
      const c = solids[owner[i]].pos;
      const d = new THREE.Vector3(b[0] - c[0] + (r() - 0.5) * 0.5, b[1] - c[1] + (r() - 0.5) * 0.5, b[2] - c[2] + (r() - 0.5) * 0.5).normalize();
      const dist = 0.35 + r() * 0.8;   // a calm break: the cubes loosen and lift, they don't explode
      return [b[0] + d.x * dist, Math.max(0.25, b[1] + d.y * dist + 0.25 + r() * 0.55), b[2] + d.z * dist * 0.7];
    });
    const axis = base.map(() => new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize());
    const spin = base.map(() => (r() - 0.5) * 2.4);
    const delay = base.map(() => r());
    // Cube colours: white and greys, a rare violet one.
    const violet = new THREE.Color(token("--ov-glint", "#a891f2")), grey = new THREE.Color("#8e8e94"), paper = new THREE.Color("#f2f2f3");
    violet.lerp(paper, 0.3);
    const tone = base.map(() => { const t = r(); return t < 0.035 ? violet : t < 0.24 ? grey : paper; });
    const shade = base.map(() => 0.74 + r() * 0.2);
    const slots = [];
    const span = Math.ceil(Math.sqrt(N) * 1.2);
    for (let i = -span; i < span; i++) for (let j = -span; j < span; j++) slots.push([(i + 0.5) * P, (j + 0.5) * P]);
    const shapeD = ([x, z]) => Math.pow(Math.abs(x) / 1.55, 4) + Math.pow(Math.abs(z), 4);
    slots.sort((A, B) => shapeD(A) - shapeD(B));
    const chosen = slots.slice(0, N).sort((A, B) => A[0] - B[0] || A[1] - B[1]);
    const order = base.map((_, i) => i).sort((A, B) => base[A][0] - base[B][0] || base[A][2] - base[B][2]);
    const grid = new Array(N);
    order.forEach((idx, k) => { grid[idx] = [chosen[k][0], P * 0.46, chosen[k][1] + 0.4]; });

    // Matte, grainy cube faces (film grain + a soft speckle), so this room reads as its own thing.
    const tile = document.createElement("canvas");
    tile.width = tile.height = 128;
    const t = tile.getContext("2d");
    t.fillStyle = "#9a9a9f"; t.fillRect(0, 0, 128, 128);
    t.fillStyle = "#f4f4f4"; t.fillRect(5, 5, 118, 118);
    const tg = t.getImageData(0, 0, 128, 128), tr = rng(19);
    for (let i = 0; i < tg.data.length; i += 4) {
      const n = (tr() - 0.5) * 46 + (tr() < 0.02 ? -60 : 0);
      tg.data[i] = Math.max(0, Math.min(255, tg.data[i] + n));
      tg.data[i + 1] = Math.max(0, Math.min(255, tg.data[i + 1] + n));
      tg.data[i + 2] = Math.max(0, Math.min(255, tg.data[i + 2] + n));
    }
    t.putImageData(tg, 0, 0);
    const tileTex = new THREE.CanvasTexture(tile);
    tileTex.colorSpace = THREE.SRGBColorSpace;
    const cubes = new THREE.InstancedMesh(new THREE.BoxGeometry(P * 0.94, P * 0.94, P * 0.94),
      new THREE.MeshStandardMaterial({ color: token("--ov-solid", "#d6d6d9"), map: tileTex, roughness: 0.92, metalness: 0 }), N);
    cubes.castShadow = cubes.receiveShadow = true;
    cubes.frustumCulled = false;
    cubes.visible = false;
    const tint = new THREE.Color();
    for (let i = 0; i < N; i++) cubes.setColorAt(i, tint.copy(tone[i]).multiplyScalar(shade[i]));
    scene.add(cubes);

    const m4 = new THREE.Matrix4(), pos = new THREE.Vector3(), quat = new THREE.Quaternion(), scl = new THREE.Vector3();
    function updateCubes(v, time) {
      cubes.visible = v > 0;
      const scanY = lerp(3.3, -0.25, inOut(clamp01(v / 0.34)));
      scan.constant = v > 0 ? scanY : 99;
      solids.forEach((s) => { s.mesh.visible = v < 0.35; });
      if (!cubes.visible) return;
      for (let i = 0; i < N; i++) {
        const b = base[i], d = drift[i], gr = grid[i];
        // Overlapping phases: the scan builds the cubes, they lift off before the scan ends, and they start
        // settling while the last ones still drift. Each phase is eased; nothing pops.
        const k = clamp01((b[1] + P * 0.5 - scanY) / 0.45);
        const dT = inOut(clamp01((v - 0.26 - delay[i] * 0.12) / 0.32));
        const sT = inOut(clamp01((v - 0.54 - delay[i] * 0.14) / 0.3));
        const float = Math.sin(time * 0.6 + i * 1.7) * 0.05 * dT * (1 - sT);
        pos.set(lerp(b[0], d[0], dT), lerp(b[1], d[1], dT) + float, lerp(b[2], d[2], dT));
        pos.set(lerp(pos.x, gr[0], sT), lerp(pos.y, gr[1], sT) + Math.sin(Math.PI * sT) * 0.3, lerp(pos.z, gr[2], sT));
        quat.setFromAxisAngle(axis[i], spin[i] * dT * (1 - sT) + time * 0.2 * dT * (1 - sT));
        scl.setScalar(k > 0 ? outCubic(k) : 0.0001);
        cubes.setMatrixAt(i, m4.compose(pos, quat, scl));
        cubes.setColorAt(i, tint.copy(tone[i]).multiplyScalar(shade[i] * (1 + 0.4 * (k > 0 && k < 1 ? 1 - k : 0))));
      }
      cubes.instanceMatrix.needsUpdate = true;
      cubes.instanceColor.needsUpdate = true;
    }

    // Eye: a full-screen quad drawn after the room, its pupil see-through.
    const eyeU = {
      uCenter: { value: new THREE.Vector2() }, uScale: { value: 300 }, uLook: { value: new THREE.Vector2() },
      uPupil: { value: 0.1 }, uOpen: { value: 1 }, uZoom: { value: 1 }, uWindow: { value: 0.3 }, uHighlight: { value: 1 }, uTime: { value: 0 }, uLight: { value: new THREE.Vector2() },
      uIris: { value: new THREE.Vector3(...rgb(token("--ov-iris", "#2c2c31"))) },
      uIris2: { value: new THREE.Vector3(...rgb(token("--ov-iris-2", "#b9b9be"))) },
      uSclera: { value: new THREE.Vector3(...rgb(token("--ov-sclera", "#c9c9cc"))) },
      uSkin: { value: new THREE.Vector3(...rgb(token("--ov-skin", "#0d0c11"))) },
      uGlint: { value: new THREE.Vector3(...rgb(token("--ov-glint", "#a891f2"))) },
      uLime: { value: new THREE.Vector3(...rgb(token("--ov-lime", "#d4f53c"))) },
    };
    const eyeScene = new THREE.Scene();
    const eyeCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const eye = new THREE.Mesh(new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({ vertexShader: EYE_VERT, fragmentShader: EYE_FRAG, uniforms: eyeU, transparent: true, depthTest: false, depthWrite: false }));
    eye.frustumCulled = false;
    eyeScene.add(eye);

    const view = { w: 1, h: 1, dpr: 1, zoomMax: 30 };
    /* The story inside the pupil, in the same WebGL context: ~24k fine luminous particles. First chaos, tangled
       streams drifting through a flow field with soft motion trails; then they condense, staggered, into one precise
       structure, a grid floor of light seen in perspective, which breathes; as the pupil opens the camera sinks
       into it and it dissolves while the room's own floor takes over. Clipped to the pupil, additive, subtle. */
    const head = root.querySelector(".nb-ov__head");
    const PN = small ? 14000 : 24000;
    const pGeo = new THREE.BufferGeometry();
    {
      const pr = rng(53), aGrid = new Float32Array(PN * 3), aSeed = new Float32Array(PN * 4), aStream = new Float32Array(PN * 4), aMinor = new Float32Array(PN);
      const STREAMS = 40;
      const streams = Array.from({ length: STREAMS }, () => [pr(), pr(), pr(), pr()]);
      for (let i = 0; i < PN; i++) {
        // order: points along the lines of a fine square lattice (alternating directions)
        // A fine lattice (a line every 0.4) on the room floor's own grid: every other line is one of the room's
        // floor lines (every 0.8), so the two floors coincide at the hand-over and the in-between lines fade out.
        const onX = pr() < 0.5;
        const li = onX ? Math.floor(pr() * 17) - 9 : Math.floor(pr() * 19) - 9;
        if (onX) { aGrid[i * 3] = -3.6 + pr() * 7.2; aGrid[i * 3 + 2] = li * 0.4; }
        else { aGrid[i * 3] = li * 0.4; aGrid[i * 3 + 2] = -3.6 + pr() * 6.4; }
        aGrid[i * 3 + 1] = 0.004;
        aMinor[i] = Math.abs(li) % 2;
        aSeed[i * 4] = pr(); aSeed[i * 4 + 1] = pr(); aSeed[i * 4 + 2] = pr(); aSeed[i * 4 + 3] = pr();
        // chaos: each particle rides one of the tangled streams (its four constants), at its own place along it
        const st = streams[i % STREAMS];
        aStream.set(st, i * 4);
      }
      pGeo.setAttribute("position", new THREE.BufferAttribute(aGrid, 3));
      pGeo.setAttribute("aSeed", new THREE.BufferAttribute(aSeed, 4));
      pGeo.setAttribute("aStream", new THREE.BufferAttribute(aStream, 4));
      pGeo.setAttribute("aMinor", new THREE.BufferAttribute(aMinor, 1));
    }
    const pU = {
      uT: { value: 0 }, uK: { value: 0 }, uH: { value: 0 }, uAlpha: { value: 0 }, uDpr: { value: 1 }, uSize: { value: 1 },
      uClip: { value: new THREE.Vector3(0, 0, 0) }, uFocus: { value: 4.6 },
      uViolet: { value: new THREE.Vector3(...rgb(token("--ov-glint", "#a891f2"))) }, uLime: { value: new THREE.Vector3(...rgb(token("--ov-lime", "#d4f53c"))) },
    };
    const P_VERT = `
      attribute vec4 aSeed, aStream; attribute float aMinor;
      uniform float uT, uK, uDpr, uSize, uFocus, uH;
      uniform vec3 uViolet;
      varying float vA; varying vec3 vC; varying vec2 vDir; varying float vStretch, vSpark;
      // A tangled stream: a smooth 3D curve with a second, faster harmonic; particles flow along it.
      vec3 stream(float s, float t) {
        vec4 h = aStream * 6.2831;
        float u = s * 2.6 + t * 0.16 + h.x;
        vec3 c = vec3(sin(u * 0.9 + h.y) * 1.35, sin(u * 1.4 + h.z) * 0.62 + 0.5, cos(u * 1.1 + h.w) * 1.05 - 0.6);
        c += 0.24 * vec3(sin(u * 2.9 + h.w), cos(u * 2.3 + h.x), sin(u * 3.3 + h.y));
        return c;
      }
      void main() {
        float t = uT;
        float s = fract(aSeed.w + t * 0.02);
        vec3 lat = (aSeed.xyz - 0.5) * vec3(0.035, 0.035, 0.035);        // a fine ribbon, not a line
        vec3 c0 = stream(s, t) + lat, c1 = stream(s - 0.012, t - 0.12) + lat;
        float k = clamp((uK - aSeed.x * 0.4) / 0.6, 0.0, 1.0);
        k = k * k * k * (k * (k * 6.0 - 15.0) + 10.0);
        vec3 g = position;
        float d = length(g.xz);
        g.y += 0.012 * sin(d * 1.6 - uT * 0.8) * k;                    // it breathes, barely
        vec3 p = mix(c0, g, k), pPrev = mix(c1, g, k);
        vec4 mv = modelViewMatrix * vec4(p, 1.0), mvP = modelViewMatrix * vec4(pPrev, 1.0);
        gl_Position = projectionMatrix * mv;
        vec4 cp = projectionMatrix * mvP;
        vec2 sv = (gl_Position.xy / gl_Position.w - cp.xy / cp.w);
        float sl = length(sv) * 45.0 * (1.0 - k);
        vDir = sl > 0.001 ? normalize(sv) : vec2(1.0, 0.0);
        vStretch = clamp(sl, 0.0, 2.5);                                 // soft motion trails while they flow
        float depth = -mv.z, coc = abs(depth - uFocus) * 0.5;           // depth of field
        vSpark = step(0.9986, aSeed.z);
        float sz = uSize * (0.8 + aSeed.y * 0.7) * (1.0 + vSpark * 0.6) * (1.0 + coc * 1.6);
        gl_PointSize = clamp(sz * uDpr * 7.0 / depth * (1.0 + vStretch), 1.2, 64.0);
        float fog = 1.0 - smoothstep(5.5, 9.0, depth);
        vA = (0.6 + 0.8 * aSeed.z) / ((1.0 + coc * 1.6) * (1.0 + coc * 1.6)) / (1.0 + vStretch * 0.5) * fog * (1.0 - aMinor * uH);
        float core = 1.0 - smoothstep(0.0, 1.6, length(p - vec3(0.0, 0.5, -0.6)) * (1.0 - k) + d * 0.55 * k);
        vC = mix(vec3(0.88, 0.88, 0.92), uViolet * 1.15, core * 0.5);
      }`;
    const P_FRAG = `
      precision highp float;
      uniform float uAlpha; uniform vec3 uClip, uLime;
      varying float vA; varying vec3 vC; varying vec2 vDir; varying float vStretch, vSpark;
      void main() {
        vec2 q = gl_PointCoord - 0.5;
        q.y = -q.y;
        vec2 a = vec2(dot(q, vDir), dot(q, vec2(-vDir.y, vDir.x)));
        a.x /= 1.0 + vStretch;                                       // stretched along the motion: soft trails
        a *= 1.0 + vStretch;
        float g = exp(-dot(a, a) * 26.0);
        if (g < 0.01) discard;
        float dc = length(gl_FragCoord.xy - uClip.xy);
        float clip = 1.0 - smoothstep(uClip.z * 0.84, uClip.z, dc);   // only inside the pupil, with a soft edge
        vec3 col = mix(vC, uLime, vSpark);
        gl_FragColor = vec4(col * g * vA * uAlpha * clip, 1.0);
      }`;
    const pMat = new THREE.ShaderMaterial({ vertexShader: P_VERT, fragmentShader: P_FRAG, uniforms: pU, transparent: true,
      depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending });
    const pts = new THREE.Points(pGeo, pMat);
    pts.frustumCulled = false;
    const pScene = new THREE.Scene(), pCam = new THREE.PerspectiveCamera(42, 1, 0.05, 60);
    pScene.add(pts);
    let pOn = 0;
    const ownCam = new THREE.PerspectiveCamera(), qOwn = new THREE.Quaternion();   // a camera, so lookAt faces -z
    function updateParticles(p, dt) {
      const st = clamp01((p - 0.17) / 0.17);
      // Hand-over: the particle camera glides back to the room camera (same floor, same horizon) while the room
      // fades up behind it; the floor of light stays on the room's floor grid and fades last.
      const h = inOut(clamp01((p - 0.3) / 0.16)), out = smooth(clamp01((p - 0.38) / 0.1));
      const env = smooth(clamp01(st / 0.22)) * (1 - out);
      pOn = env;
      if (env <= 0.001) return;
      pU.uT.value += dt;
      pU.uK.value = inOut(clamp01((st - 0.3) / 0.55));
      pU.uAlpha.value = env;
      pU.uH.value = h;
      const zv = eyeU.uZoom.value;
      pU.uClip.value.set(eyeU.uCenter.value.x + eyeU.uLook.value.x * eyeU.uScale.value, eyeU.uCenter.value.y + eyeU.uLook.value.y * eyeU.uScale.value,
        eyeU.uPupil.value * zv * eyeU.uScale.value * (1 + 2 * h));
      const drift = Math.sin(pU.uT.value * 0.25) * 0.12 * (1 - h);
      ownCam.position.set(drift, 1.0, 3.4);
      ownCam.lookAt(drift * 0.4, 0.2, -1.2);
      pCam.position.lerpVectors(ownCam.position, camera.position, h);
      qOwn.copy(ownCam.quaternion).slerp(camera.quaternion, h);
      pCam.quaternion.copy(qOwn);
      pCam.fov = lerp(42, camera.fov, h);
      pCam.updateProjectionMatrix();
      pU.uFocus.value = lerp(4.6, pCam.position.length() * 0.9, h);
    }
    function resize() {
      const w = stage.clientWidth, h = stage.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      const dpr = renderer.getPixelRatio();
      Object.assign(view, { w, h, dpr });
      camera.aspect = w / h;
      camera.fov = Math.min(72, Math.max(40, (2 * Math.atan(Math.tan((25 * Math.PI) / 180) / camera.aspect) * 180) / Math.PI));
      camera.updateProjectionMatrix();
      // The eye leaves the top-left for the heading and the bottom for the captions.
      const narrow = w < 700;
      let S = narrow ? Math.min(w * 0.44, h * 0.3) : Math.min(w * 0.32, h * 0.42);
      let ex = w * (narrow ? 0.5 : 0.6), ey = h * (narrow ? 0.5 : 0.55);   // from the top left
      if (narrow) {
        // Phones: the eye sits in the gap between the heading and the caption, never under them.
        const sb = stage.getBoundingClientRect();
        const top = head.getBoundingClientRect().bottom - sb.top, bottom = root.querySelector(".nb-ov__captions").getBoundingClientRect().top - sb.top;
        if (bottom - top > 80) { S = Math.min(S, (bottom - top) / 0.95); ey = top + (bottom - top) * 0.5; }
      }
      eyeU.uScale.value = S * dpr;
      Object.assign(view, { ex, ey, S });
      pCam.aspect = w / h; pCam.updateProjectionMatrix();
      pU.uDpr.value = dpr; pU.uSize.value = Math.min(1.6, Math.max(0.8, h / 700));
      eyeU.uCenter.value.set(ex * dpr, (h - ey) * dpr);
      // Zoom until the pupil covers the farthest corner of the screen.
      const far = Math.max(Math.hypot(ex, ey), Math.hypot(w - ex, ey), Math.hypot(ex, h - ey), Math.hypot(w - ex, h - ey));
      view.zoomMax = (far + h * 0.06) / (0.13 * S) * 1.15;
      draw();
    }
    const ro = new ResizeObserver(resize);
    ro.observe(stage);

    const ptr = { x: 0, y: 0, tx: 0.25, ty: 0.1, speed: 0, lastInput: -1e9, real: false };
    const autopilotOn = () => !ptr.real && performance.now() - ptr.lastInput > 2000;
    const onPointer = (e) => {
      const r2 = stage.getBoundingClientRect();
      ptr.tx = ((e.clientX - r2.left) / r2.width) * 2 - 1;
      ptr.ty = -(((e.clientY - r2.top) / r2.height) * 2 - 1);
      ptr.lastInput = performance.now();
      if (e.pointerType !== "touch") ptr.real = true;
      wake();
    };
    stage.addEventListener("pointermove", onPointer, { passive: true, ...sig });
    stage.addEventListener("pointerdown", onPointer, { passive: true, ...sig });

    const caps = [...root.querySelectorAll(".nb-ov__captions li")];
    const dots = [...root.querySelectorAll(".nb-ov__dots i")];
    const hint = root.querySelector(".nb-ov__hint");
    let capIndex = 0, lastOut = -1, lastGrain = "";

    let p = 0, target = 0, time = 0, raf = 0, last = 0, visible = true, pupilNear = 0;
    const look = new THREE.Vector2(), sacc = new THREE.Vector2();
    let blinkAt = 2.5, blinkT = -1, saccAt = 0.8, blinkDur = 0.26;
    const spotAim = new THREE.Vector3(0.5, 0.8, 0), ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
    const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();

    function measure() {
      const rect = root.getBoundingClientRect();
      target = storyAt(clamp01(-rect.top / Math.max(1, rect.height - innerHeight)));
      visible = rect.bottom > 0 && rect.top < innerHeight;
    }

    function draw(dt = 0) {
      const s = stateAt(p);
      const { zoom, vox } = s;
      if (autopilotOn()) {
        ptr.tx = 0.62 * Math.sin(time * 0.47) + 0.18 * Math.sin(time * 1.21 + 1);
        ptr.ty = 0.42 * Math.sin(time * 0.66 + 0.5) + 0.12 * Math.sin(time * 1.83);
      }
      const k = 1 - Math.exp(-dt * 7);
      const ox = ptr.x, oy = ptr.y;
      ptr.x += (ptr.tx - ptr.x) * k; ptr.y += (ptr.ty - ptr.y) * k;
      const sp = dt ? Math.hypot(ptr.x - ox, ptr.y - oy) / dt : 0;
      ptr.speed += (Math.min(sp, 3) - ptr.speed) * (1 - Math.exp(-dt * 4));

      if (zoom < 0.999) {
        const lookT = new THREE.Vector2(ptr.x * 0.3, (ptr.y + 0.08) * 0.13);
        if (time > saccAt) { sacc.set((Math.random() - 0.5) * 0.014, (Math.random() - 0.5) * 0.008); saccAt = time + 0.5 + Math.random() * 1.2; }
        lookT.add(sacc).multiplyScalar(1 - smooth(clamp01(zoom / 0.45)));
        look.lerp(lookT, 1 - Math.exp(-dt * 16));
        // Natural blinks: randomised, now and then a double; fast close, slower open; never during the dive.
        if (blinkT < 0 && time > blinkAt && zoom < 0.02) { blinkT = 0; blinkDur = 0.24 + Math.random() * 0.08; }
        let open = 1;
        if (blinkT >= 0) {
          blinkT += dt / blinkDur;
          const c = blinkT < 0.32 ? Math.pow(blinkT / 0.32, 1.6) : 1 - io2((blinkT - 0.32) / 0.68);
          open = 1 - clamp01(c);
          if (blinkT >= 1) { blinkT = -1; blinkAt = time + (Math.random() < 0.18 ? 0.22 : 2.4 + Math.random() * 4.2); }
        }
        eyeU.uLook.value.copy(look);
        eyeU.uOpen.value = open;
        // The pupil opens as you scroll closer, tightens a little when the pointer comes near the eye.
        const pdx = ptr.x - ((view.ex ?? 0) / view.w * 2 - 1), pdy = ptr.y - (1 - (view.ey ?? 0) / view.h * 2);
        const nearP = ptr.real ? 1 - clamp01(Math.hypot(pdx, pdy) / 0.8) : 0;
        pupilNear += (nearP - pupilNear) * (1 - Math.exp(-dt * 3));
        eyeU.uPupil.value = 0.1 * (1 + Math.min(ptr.speed, 2.5) * 0.12 + zoom * 0.34 - pupilNear * 0.14 * (1 - zoom)) + Math.sin(time * 0.9) * 0.002;
        eyeU.uLight.value.set(ptr.x, ptr.y);
        eyeU.uZoom.value = Math.pow(view.zoomMax, Math.pow(zoom, 1.25));
        eyeU.uWindow.value = smooth(clamp01((p - 0.31) / 0.15));      // the pupil opens slowly, with a soft edge
        eyeU.uHighlight.value = 1 - smooth(clamp01(zoom / 0.3));
        eyeU.uTime.value = time;
      }

      const settle = inOut(clamp01((vox - 0.5) / 0.46));
      camPos.set(0, 1.55, lerp(11, 7.4, zoom));
      camPos.lerp(v3.set(0, 5.6, 8.2), settle);
      camLook.set(0, 1.0, 0).lerp(v3.set(0, -0.2, 0.1), settle);
      const fit = Math.max(1, 1.15 / Math.max(camera.aspect, 0.45)) ** 0.35;
      camera.position.copy(camLook).add(camPos.sub(camLook).multiplyScalar(fit));
      camera.position.x += ptr.x * 0.28 * zoom; camera.position.y += ptr.y * 0.14 * zoom;
      camera.lookAt(camLook);
      camera.updateMatrixWorld();
      updateParticles(p, dt);

      ndc.set(ptr.x, ptr.y);
      ray.setFromCamera(ndc, camera);
      const hit = ray.intersectObjects([floor, wall], false)[0];
      if (hit) spotAim.lerp(hit.point, 1 - Math.exp(-dt * 6));
      spot.target.position.copy(spotAim);
      spot.position.set(spotAim.x * 0.35, 6.4, 5.2);
      spot.intensity = lerp(44, 74, zoom);
      // Hand-over: the room dims and the caption fades as the panels come in.
      // Film grain over the room, rising as we arrive in it.
      const grainV = (smooth(clamp01((zoom - 0.55) / 0.45)) * 0.6 + 0.4 * smooth(clamp01(vox / 0.3))).toFixed(3);
      if (grainV !== lastGrain) { lastGrain = grainV; root.style.setProperty("--ov-grain", grainV); }
      const out = smooth(clamp01((p - 0.93) / 0.07));
      if (out !== lastOut) { lastOut = out; root.style.setProperty("--ov-out", out.toFixed(3)); }

      updateCubes(vox, time);

      const ci = captionAt(p);
      if (ci !== capIndex) {
        capIndex = ci;
        caps.forEach((c, i) => c.classList.toggle("is-on", i === ci));
        dots.forEach((d, i) => d.classList.toggle("on", i === ci));
      }
      hint.classList.toggle("is-off", p > 0.03);
      head.classList.toggle("is-off", p > 0.055);

      // The room's light fades up as the pupil opens (no jump in brightness).
      renderer.toneMappingExposure = 0.92 * (0.3 + 0.7 * smooth(clamp01((p - 0.31) / 0.16)));
      renderer.clear();
      renderer.render(scene, camera);
      if (zoom < 0.999) renderer.render(eyeScene, eyeCam);
      if (pOn > 0.001) renderer.render(pScene, pCam);
    }

    function frame(now) {
      raf = 0;
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000) || 0);
      last = now; time += dt;
      measure();
      p = p + (target - p) * (1 - Math.pow(0.006, dt));   // ~0.08 a frame at 60 fps: smooth, slightly behind
      if (Math.abs(target - p) < 0.0002) p = target;
      draw(dt);
      loop();
    }
    // Runs only while the track is on screen and the tab is visible.
    const loop = () => { if (!dead && !raf && visible && !document.hidden) raf = requestAnimationFrame(frame); };
    function wake() { if (dead) return; measure(); if (!raf) last = performance.now(); loop(); }
    addEventListener("scroll", wake, { passive: true, ...sig });
    document.addEventListener("visibilitychange", () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else wake(); }, sig);
    const vio = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wake(); else { cancelAnimationFrame(raf); raf = 0; } });
    vio.observe(root);

    measure(); p = target;
    resize();
    root.classList.add("ready");
    wake();

    return {
      destroy() {
        dead = true;
        cancelAnimationFrame(raf); raf = 0;
        ac.abort(); ro.disconnect(); vio.disconnect();
        root.classList.remove("ready");
        scene.traverse((o) => { o.geometry?.dispose?.(); if (o.material) [].concat(o.material).forEach((m) => { m.map?.dispose?.(); m.dispose?.(); }); });
        eye.geometry.dispose(); eye.material.dispose(); pGeo.dispose(); pMat.dispose();
        renderer.dispose();
        renderer.forceContextLoss();
      },
    };
  }
})();

/* ---------------------------------------------------------------- 2. Pinned panels */
(() => {
  const sec = document.querySelector("[data-hs]");
  if (!sec) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const viewport = sec.querySelector(".nb-hs__viewport");
  const strip = sec.querySelector(".nb-hs__strip");
  const panels = [...strip.querySelectorAll(".nb-panel")];
  const syms = panels.map((p) => p.querySelector(".nb-sym"));
  const count = sec.querySelector(".nb-hs__count");
  const progress = sec.querySelector(".nb-hs__progress");
  // Landscape screens pin the strip; phones and portrait tablets stack the cards (shot on top, copy below).
  const pinnable = () => !reduced && innerWidth >= 700 && innerHeight >= 600 && innerWidth > innerHeight * 1.1;

  // Phones: the steps stack and rise in one by one.
  if (!reduced && "IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); } }), { threshold: 0.15 });
    panels.forEach((p) => io.observe(p));
  }

  const SPEED = 1.6; // the cards travel faster than the page scrolls, so the four steps take less scrolling
  let dist = 0, top = 0, raf = 0, last = -1, pinned = false, ps = -1, lastT = 0;
  function measure() {
    pinned = pinnable();
    sec.classList.toggle("is-pinned", pinned);
    if (!pinned) {
      sec.style.height = ""; strip.style.transform = ""; sec.dataset.hold = 0;
      panels.forEach((pn) => { pn.style.removeProperty("--a"); pn._a = undefined; });
      return;
    }
    const pad = parseFloat(getComputedStyle(viewport).paddingLeft);
    dist = Math.max(0, strip.scrollWidth + pad * 2 - viewport.clientWidth);
    // One pixel of scroll moves the strip SPEED pixels sideways, then a short hold on the goal panel.
    const hold = Math.round(innerHeight * 0.3);
    sec.dataset.hold = hold;
    sec.style.height = `${innerHeight + Math.round(dist / SPEED) + hold}px`;
    top = sec.getBoundingClientRect().top + scrollY;
    last = -1; ps = -1; update();
  }
  // The strip follows the scroll through a soft lerp (~0.14 a frame at 60 fps), so a wheel notch glides
  // instead of stepping; it settles exactly on the scroll position.
  function update(now = performance.now()) {
    raf = 0;
    if (!pinned) return;
    const target = dist ? Math.min(1, Math.max(0, (scrollY - top) * SPEED / dist)) : 0;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000)); lastT = now;
    if (ps < 0 || reduced || Math.abs(target - ps) * dist > innerHeight * 2) ps = target;
    else ps += (target - ps) * (1 - Math.exp(-dt * 9));
    if (Math.abs(target - ps) * dist < 0.3) ps = target;
    const p = ps;
    if (p !== target) raf = requestAnimationFrame(update);
    // Coming in from the eye: the panels rise and brighten over most of a screen of scroll.
    const ent = Math.min(1, Math.max(0, (scrollY - (top - innerHeight)) / (innerHeight * 0.85)));
    const entS = (ent * ent * (3 - 2 * ent)).toFixed(3);
    if (sec.style.getPropertyValue("--hs-in") !== entS) sec.style.setProperty("--hs-in", entS);
    if (p === last) return;
    last = p;
    const x = -p * dist;
    strip.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0)`;
    progress.style.setProperty("--p", p.toFixed(4));
    count.textContent = String(Math.round(p * (panels.length - 1)) + 1).padStart(2, "0");
    const vw = viewport.clientWidth;
    // Each card wakes up as it reaches the middle: its symbol assembles (block 3 reads panel._a) and the copy
    // brightens; it comes apart again, gently, as the card slides away.
    panels.forEach((panel, k) => {
      if (!syms[k]) return;
      const centre = panel.offsetLeft + x + panel.offsetWidth / 2;
      const off = (centre - vw / 2) / vw;
      const t = Math.min(1, Math.max(0, 1 - (Math.abs(off) - 0.08) / 0.55));
      const a = t * t * (3 - 2 * t);
      panel.style.setProperty("--a", a.toFixed(3));
      panel._a = a;
    });
  }
  addEventListener("scroll", () => { if (!raf) { lastT = performance.now(); raf = requestAnimationFrame(update); } }, { passive: true });
  let rt = 0;
  addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(measure, 120); });
  // Sections above change height while they load (the eye track, the work carousel): re-measure.
  new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(measure, 120); }).observe(document.body);
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(measure);
  measure();
})();

/* ---------------------------------------------------------------- 3. Symbols that assemble themselves */
/* Monochrome primitives (dots, hairlines, tiles, arcs) with one violet and one tiny lime accent. Each symbol has an
   assembly value P (0 → 1) that eases toward the card's activation (pinned strip) or to 1 once a stacked card is in
   view, so assembling always takes ~1.5 s, staggered per piece, and never snaps. Reduced motion: drawn assembled. */
(() => {
  const els = [...document.querySelectorAll(".nb-sym")];
  if (!els.length) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const hs = document.querySelector("[data-hs]");
  const INK = [244, 241, 234], GREY = [150, 146, 160], VIOLET = [168, 145, 242], LIME = [212, 245, 60];
  const col = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const io = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const out = (t) => 1 - Math.pow(1 - t, 3);
  const lerp = (a, b, t) => a + (b - a) * t;
  const stage = (P, d, len) => clamp01((P - d) / len);
  const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  /* ---- Geometry, in units where the symbol spans about −1…1 ---- */
  function frameSeed() {
    const r = rng(11), frags = [], noise = [];
    const X = 0.8, Y = 0.62, L = 0.3;
    const segs = [];
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      segs.push([sx * X, sy * Y, sx * (X - L), sy * Y]);
      segs.push([sx * X, sy * Y, sx * X, sy * (Y - L)]);
    }
    const ticks = [[0, -0.34, 0, -0.17], [0, 0.17, 0, 0.34], [-0.34, 0, -0.17, 0], [0.17, 0, 0.34, 0]];
    const add = (sg, n, tick) => {
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        frags.push({ tx: lerp(sg[0], sg[2], t), ty: lerp(sg[1], sg[3], t), dir: Math.atan2(sg[3] - sg[1], sg[2] - sg[0]),
          sx: (r() - 0.5) * 2.3, sy: (r() - 0.5) * 1.9, a0: r() * Math.PI, d: r() * 0.32, ph: r() * 6.28, tick });
      }
    };
    segs.forEach((sg) => add(sg, 9, false));
    ticks.forEach((sg) => add(sg, 4, true));
    for (let i = 0; i < 26; i++) noise.push({ x: (r() - 0.5) * 2.2, y: (r() - 0.5) * 1.8, ph: r() * 6.28, s: 0.5 + r() });
    return { segs, ticks, frags, noise };
  }
  function modelSeed() {
    const xs = [-0.78, -0.26, 0.26, 0.78], ys = [-0.5, 0, 0.5];
    const nodes = [];
    ys.forEach((y, j) => xs.forEach((x, i) => nodes.push({ x, y, sq: (i + j) % 3 === 1, d: (j * 4 + i) * 0.022 })));
    const id = (i, j) => j * 4 + i;
    const edges = [[id(0,0),id(1,0)],[id(1,0),id(2,0)],[id(2,0),id(3,0)],[id(0,1),id(1,1)],[id(1,1),id(2,1)],[id(2,1),id(3,1)],
      [id(0,2),id(1,2)],[id(2,2),id(3,2)],[id(0,0),id(0,1)],[id(1,0),id(1,1)],[id(2,1),id(2,2)],[id(3,0),id(3,1)],[id(1,1),id(1,2)],[id(3,1),id(3,2)],[id(1,2),id(2,2)]];
    const path = [id(0,0), id(1,0), id(1,1), id(2,1), id(2,2), id(3,2)];
    return { nodes, edges, path };
  }
  function tangibleSeed() {
    const r = rng(23);
    const T = (x, y, w, h, kind) => ({ x, y, w, h, kind, ox: (r() - 0.5) * 1.8, oy: (r() - 0.5) * 1.4, rot: (r() - 0.5) * 1.0, d: 0 });
    const tiles = [
      T(-0.6, -0.5, 0.5, 0.08, "head"), T(0.42, -0.52, 0.16, 0.12, "dot"), T(-0.6, -0.36, 0.3, 0.05, "sub"),
      T(-0.6, -0.2, 1.2, 0.13, "row"), T(-0.6, -0.02, 1.2, 0.13, "row"), T(-0.6, 0.16, 1.2, 0.13, "row"),
      T(-0.6, 0.38, 0.42, 0.13, "btn"), T(0.3, 0.385, 0.3, 0.12, "toggle"),
    ];
    tiles.forEach((t, i) => (t.d = i * 0.055));
    return { tiles };
  }
  function deliverySeed() {
    const r = rng(37), bars = [];
    const ys = [-0.3, -0.1, 0.1, 0.3], widths = [[0.18, 0.32, 0.12], [0.1, 0.24, 0.3], [0.28, 0.14], [0.16, 0.36, 0.08]];
    ys.forEach((y, li) => {
      let x = -0.42 + (li === 1 || li === 2 ? 0.1 : 0);
      widths[li].forEach((w, k) => { bars.push({ x, y, w, li, k, ox: 0.8 + r() * 0.6, d: 0.12 + li * 0.07 + k * 0.035, hi: li === 1 && k === 1 }); x += w + 0.05; });
    });
    return { bars };
  }
  const SEEDS = { frame: frameSeed, model: modelSeed, tangible: tangibleSeed, delivery: deliverySeed };

  /* ---- Drawing. U: px per unit, (cx, cy): centre, t: time, P: assembly ---- */
  function drawFrame(c, s, U, cx, cy, P, t) {
    const lw = Math.max(1, U * 0.009);
    const E = io(stage(P, 0.5, 0.4));
    // Noise that never locks in: it fades as the frame finds its point.
    s.noise.forEach((n) => {
      const x = cx + (n.x + Math.sin(t * 0.3 + n.ph) * 0.04) * U, y = cy + (n.y + Math.cos(t * 0.27 + n.ph) * 0.04) * U;
      c.fillStyle = col(GREY, 0.08 + (1 - E) * 0.28); c.fillRect(x, y, 1.6 * n.s, 1.6 * n.s);
    });
    // Fragments drift in and lock onto the corner brackets and the crosshair.
    s.frags.forEach((f, i) => {
      // Every fragment is fully locked by P ≈ 0.62, so nothing stays slightly off-angle while the card is active.
      const e = io(stage(P, f.d * 0.5, 0.46));
      const dx = Math.sin(t * 0.35 + f.ph) * 0.06 * (1 - e), dy = Math.cos(t * 0.31 + f.ph) * 0.06 * (1 - e);
      const x = cx + lerp(f.sx + dx, f.tx, e) * U, y = cy + lerp(f.sy + dy, f.ty, e) * U;
      const ang = lerp(f.a0, f.dir, e), len = U * (0.025 + (f.tick ? 0.02 : 0.016) * e);
      // Once the brackets are continuous hairlines the fragments hand over to them and fade.
      c.strokeStyle = col(f.tick ? GREY : INK, (0.22 + 0.62 * e) * (1 - 0.95 * E)); c.lineWidth = lw * (f.tick ? 0.9 : 1.15);
      c.beginPath(); c.moveTo(x - Math.cos(ang) * len, y - Math.sin(ang) * len); c.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len); c.stroke();
    });
    // Once locked, the brackets become continuous hairlines.
    if (E > 0) {
      c.strokeStyle = col(INK, 0.75 * E * E); c.lineWidth = lw * 1.2; c.lineCap = "round";
      s.segs.forEach((g) => { c.beginPath(); c.moveTo(cx + g[0] * U, cy + g[1] * U); c.lineTo(cx + g[2] * U, cy + g[3] * U); c.stroke(); });
      // The crosshair ticks hand over to clean hairlines too.
      c.strokeStyle = col(GREY, 0.85 * E * E); c.lineWidth = lw;
      s.ticks.forEach((g) => { c.beginPath(); c.moveTo(cx + g[0] * U, cy + g[1] * U); c.lineTo(cx + g[2] * U, cy + g[3] * U); c.stroke(); });
      // The point that matters: violet, with a quiet lime ring that breathes.
      const pulse = 0.5 + 0.5 * Math.sin(t * 1.4);
      c.fillStyle = col(VIOLET, 0.18 * E); c.beginPath(); c.arc(cx, cy, U * (0.1 + 0.02 * pulse) * E, 0, 6.283); c.fill();
      c.fillStyle = col(VIOLET, E); c.beginPath(); c.arc(cx, cy, U * 0.034 * E, 0, 6.283); c.fill();
      c.strokeStyle = col(LIME, 0.55 * E * (0.6 + 0.4 * pulse)); c.lineWidth = lw; c.beginPath(); c.arc(cx, cy, U * (0.075 + 0.012 * pulse), 0, 6.283 * E); c.stroke();
    }
  }
  function drawModel(c, s, U, cx, cy, P, t) {
    const lw = Math.max(1, U * 0.008);
    const pos = (n) => [cx + n.x * U, cy + n.y * U];
    // Hairline connections draw between the nodes…
    s.edges.forEach((e, j) => {
      const k = io(stage(P, 0.26 + j * 0.022, 0.42));
      if (k <= 0) return;
      const [ax, ay] = pos(s.nodes[e[0]]), [bx, by] = pos(s.nodes[e[1]]);
      c.strokeStyle = col(GREY, 0.55); c.lineWidth = lw;
      c.beginPath(); c.moveTo(ax, ay); c.lineTo(lerp(ax, bx, k), lerp(ay, by, k)); c.stroke();
    });
    // …then one path lights up, and a lime pulse keeps travelling along it.
    const q = io(stage(P, 0.68, 0.32));
    const pts = s.path.map((i) => pos(s.nodes[i]));
    const segL = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1])), total = segL.reduce((a, b) => a + b, 0);
    const at = (d) => { for (let i = 0; i < segL.length; i++) { if (d <= segL[i]) { const u = d / segL[i]; return [lerp(pts[i][0], pts[i + 1][0], u), lerp(pts[i][1], pts[i + 1][1], u)]; } d -= segL[i]; } return pts[pts.length - 1]; };
    if (q > 0) {
      c.strokeStyle = col(VIOLET, 0.95); c.lineWidth = lw * 2; c.lineCap = "round"; c.lineJoin = "round";
      c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
      let left = total * q;
      for (let i = 0; i < segL.length && left > 0; i++) { const u = Math.min(1, left / segL[i]); c.lineTo(lerp(pts[i][0], pts[i + 1][0], u), lerp(pts[i][1], pts[i + 1][1], u)); left -= segL[i]; }
      c.stroke();
    }
    // Nodes and states appear, staggered.
    s.nodes.forEach((n, i) => {
      const k = out(stage(P, n.d, 0.34));
      if (k <= 0) return;
      const [x, y] = pos(n), lit = q > 0.02 && s.path.includes(i) && s.path.indexOf(i) / (s.path.length - 1) <= q + 0.001;
      const r = U * 0.05 * k;
      c.fillStyle = "#16141c"; c.strokeStyle = lit ? col(VIOLET, 1) : col(INK, 0.8 * k); c.lineWidth = lw * 1.2;
      c.beginPath();
      if (n.sq) c.roundRect(x - r, y - r, r * 2, r * 2, r * 0.3); else c.arc(x, y, r, 0, 6.283);
      c.fill(); c.stroke();
      if (lit) { c.fillStyle = col(VIOLET, 0.9); c.beginPath(); c.arc(x, y, r * 0.42, 0, 6.283); c.fill(); }
    });
    if (q >= 1) {
      const [x, y] = at(((t * 0.11) % 1) * total);
      c.fillStyle = col(LIME, 0.25); c.beginPath(); c.arc(x, y, U * 0.045, 0, 6.283); c.fill();
      c.fillStyle = col(LIME, 1); c.beginPath(); c.arc(x, y, U * 0.018, 0, 6.283); c.fill();
    }
  }
  function drawTangible(c, s, U, cx, cy, P, t) {
    const lw = Math.max(1, U * 0.008);
    const fy = Math.sin(t * 0.6) * U * 0.012 * io(stage(P, 0.8, 0.2));          // idle float once assembled
    const k0 = io(stage(P, 0, 0.4));
    c.strokeStyle = col(INK, 0.32 * k0); c.lineWidth = lw;
    c.beginPath(); c.roundRect(cx - 0.72 * U, cy - 0.64 * U + fy, 1.44 * U, 1.28 * U, U * 0.07); c.stroke();
    const tog = io(stage(P, 0.86, 0.14));
    s.tiles.forEach((tl) => {
      const e = io(stage(P, tl.d, 0.55));
      if (e <= 0) return;
      const w = tl.w * U, h = tl.h * U;
      const x = cx + (tl.x + tl.ox * (1 - e)) * U, y = cy + (tl.y + tl.oy * (1 - e)) * U + fy;
      c.save(); c.translate(x + w / 2, y + h / 2); c.rotate(tl.rot * (1 - e)); c.globalAlpha = e;
      const rr = Math.min(h / 2, U * 0.03);
      if (tl.kind === "head") { c.fillStyle = col(INK, 0.92); c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, h / 2); c.fill(); }
      else if (tl.kind === "sub") { c.fillStyle = col(GREY, 0.7); c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, h / 2); c.fill(); }
      else if (tl.kind === "dot") { c.strokeStyle = col(INK, 0.6); c.lineWidth = lw; c.beginPath(); c.arc(0, 0, h / 2, 0, 6.283); c.stroke(); }
      else if (tl.kind === "row") {
        c.strokeStyle = col(INK, 0.22); c.lineWidth = lw; c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, rr); c.stroke();
        c.fillStyle = col(GREY, 0.75); c.beginPath(); c.roundRect(-w / 2 + h * 0.4, -h * 0.12, w * 0.32, h * 0.24, h * 0.12); c.fill();
        c.fillStyle = col(GREY, 0.4); c.beginPath(); c.roundRect(w * 0.18, -h * 0.12, w * 0.2, h * 0.24, h * 0.12); c.fill();
      } else if (tl.kind === "btn") { c.fillStyle = col(VIOLET, 0.95); c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, h / 2); c.fill(); }
      else if (tl.kind === "toggle") {
        c.fillStyle = tog > 0 ? `rgba(${Math.round(lerp(60, LIME[0], tog))},${Math.round(lerp(56, LIME[1], tog))},${Math.round(lerp(70, LIME[2], tog))},1)` : "rgb(60,56,70)";
        c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, h / 2); c.fill();
        const kx = lerp(-w / 2 + h / 2, w / 2 - h / 2, tog);
        c.fillStyle = tog > 0.5 ? "#141416" : col(INK, 0.95); c.beginPath(); c.arc(kx, 0, h * 0.36, 0, 6.283); c.fill();
      }
      c.restore();
    });
  }
  function drawDelivery(c, s, U, cx, cy, P, t) {
    const lw = Math.max(1.2, U * 0.012);
    const b = io(stage(P, 0, 0.45));
    c.lineCap = "round"; c.lineJoin = "round"; c.lineWidth = lw * 1.3;
    // < and > slide in from the sides.
    const chev = (sx, off) => {
      const x0 = cx + (sx * 0.62 + sx * off) * U, x1 = cx + (sx * 0.84 + sx * off) * U;
      c.strokeStyle = col(INK, 0.9 * b);
      c.beginPath(); c.moveTo(x0, cy - 0.24 * U); c.lineTo(x1, cy); c.lineTo(x0, cy + 0.24 * U); c.stroke();
    };
    chev(-1, (1 - b) * 0.6); chev(1, (1 - b) * 0.6);
    // Short bars fly in and line up into code…
    const m = io(stage(P, 0.66, 0.34));
    s.bars.forEach((br) => {
      const e = io(stage(P, br.d, 0.42));
      if (e <= 0) return;
      const h = U * 0.05, x = cx + (br.x + br.ox * (1 - e) - m * 0.02 * br.k) * U, y = cy + br.y * U - h / 2;
      c.fillStyle = br.hi ? col(VIOLET, e) : col(br.k === 0 ? INK : GREY, (br.k === 0 ? 0.85 : 0.6) * e);
      c.beginPath(); c.roundRect(x, y, br.w * U, h, h / 2); c.fill();
    });
    // …then it resolves: a lime check in a violet ring (merged, shipped).
    if (m > 0) {
      const bx = cx + 0.6 * U, by = cy + 0.5 * U, R = U * 0.16;
      c.strokeStyle = col(VIOLET, 0.9); c.lineWidth = lw;
      c.beginPath(); c.arc(bx, by, R, -Math.PI / 2, -Math.PI / 2 + 6.283 * m); c.stroke();
      const ck = io(stage(m, 0.45, 0.55));
      if (ck > 0) {
        const p0 = [bx - R * 0.45, by + R * 0.02], p1 = [bx - R * 0.1, by + R * 0.36], p2 = [bx + R * 0.5, by - R * 0.34];
        const l1 = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), l2 = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), d = (l1 + l2) * ck;
        c.strokeStyle = col(LIME, 1); c.lineWidth = lw * 1.3;
        c.beginPath(); c.moveTo(p0[0], p0[1]);
        if (d <= l1) c.lineTo(lerp(p0[0], p1[0], d / l1), lerp(p0[1], p1[1], d / l1));
        else { c.lineTo(p1[0], p1[1]); c.lineTo(lerp(p1[0], p2[0], (d - l1) / l2), lerp(p1[1], p2[1], (d - l1) / l2)); }
        c.stroke();
      }
      // A caret blinks at the end of the last line.
      const on = Math.sin(t * 3.2) > 0 ? 1 : 0.25;
      c.fillStyle = col(LIME, m * on); c.fillRect(cx + 0.33 * U, cy + 0.3 * U - U * 0.035, U * 0.022, U * 0.07);
    }
  }
  const DRAW = { frame: drawFrame, model: drawModel, tangible: drawTangible, delivery: drawDelivery };

  const items = els.map((el) => {
    const kind = el.dataset.sym, cv = el.querySelector("canvas");
    return { el, kind, cv, ctx: cv.getContext("2d"), seed: SEEDS[kind](), panel: el.closest(".nb-panel"), P: reduced ? 1 : 0, w: 0, h: 0, on: false, seen: false };
  });
  function size(it) {
    const r = it.el.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
    it.w = r.width; it.h = r.height;
    it.cv.width = Math.round(r.width * dpr); it.cv.height = Math.round(r.height * dpr);
    it.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function paint(it, t) {
    const c = it.ctx;
    c.clearRect(0, 0, it.w, it.h);
    if (!it.w) return;
    const U = Math.min(it.w * 0.44, it.h * 0.52);                 // the symbol spans ~88% of the narrow side
    DRAW[it.kind](c, it.seed, U, it.w / 2, it.h / 2, it.P, t);
  }
  let raf = 0, last = 0, T = 0;
  function frame(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now; T += dt;
    const pinned = hs?.classList.contains("is-pinned");
    let any = false;
    for (const it of items) {
      if (!it.on) continue;
      any = true;
      const target = reduced ? 1 : pinned ? (it.panel._a ?? 0) : it.seen ? 1 : 0;
      it.P += (target - it.P) * (1 - Math.exp(-dt * 1.15));       // assembling takes ~1.5–2 s, whatever the scroll speed
      if (Math.abs(target - it.P) < 0.001) it.P = target;
      paint(it, T);
    }
    if (any && !reduced && !document.hidden) raf = requestAnimationFrame(frame);
  }
  const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  const vis = new IntersectionObserver((entries) => entries.forEach((e) => {
    const it = items.find((x) => x.el === e.target);
    it.on = e.isIntersecting;
    if (e.isIntersecting && e.intersectionRatio > 0.35) it.seen = true;
    if (it.on) { if (!it.w) size(it); reduced ? paint(it, 0) : wake(); }
  }), { threshold: [0, 0.35, 0.6] });
  const ro = new ResizeObserver((ents) => ents.forEach((e) => { const it = items.find((x) => x.el === e.target); size(it); paint(it, T); }));
  items.forEach((it) => { vis.observe(it.el); ro.observe(it.el); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) wake(); });
})();
