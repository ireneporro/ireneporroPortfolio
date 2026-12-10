/* Contact + footer (agent B).
   A. Curved infinite grid (hub: curved-infinite-grid), as a slow ambient background behind the contact card:
      the More work covers (from <template id="nc-covers">) on a surface that bends away like a dome, drifting
      endlessly. CSS 3D only (no WebGL), dimmed by a paper vignette so the card stays the hero. Tiles near the
      edges open their case; the ones under the card are not clickable.
   B. Black hole dive (hub: black-hole-dive): past the giant footer, scrolling dives into a shader black hole,
      "Resume" resolves out of the dark, then cv.html opens. One WebGL context, alive only near the footer.
      Coming back from the resume (index.html#from-resume) the page lands at the footer and the hole pulls back
      out of the dark. Reduced motion: no shader, the pill is a plain link. */

/* ---------------------------------------------------------------- A. Curved infinite grid */
(() => {
  const section = document.querySelector("#contact.nb-finale");
  const cg = section?.querySelector(".nb-cg");
  if (!cg) return;
  const world = cg.querySelector(".nb-cg__world");
  // The covers live in <template id="nc-covers"> (.cv2 covers styled by next-b-grid.css, .mcv covers by next-covers.css).
  const tpl = document.getElementById("nc-covers");
  const src = tpl ? [...tpl.content.querySelectorAll("a[href]")]
    .map((a) => ({ href: a.getAttribute("href"), cover: a.querySelector(".cv2, .mcv") }))
    .filter((t) => t.cover) : [];
  if (!src.length) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const N = src.length;

  const BASE = 520;
  let tiles = [], TW = 0, TH = 0, GX = 0, GY = 0, WX = 0, WY = 0, R = 1700, built = false;
  let ox = 0, oy = 0, raf = 0, last = 0, visible = false, px = 0, py = 0, tpx = 0, tpy = 0;

  function cloneCover(c) {
    const n = c.cloneNode(true);
    n.querySelectorAll("[style*='view-transition-name']").forEach((e) => (e.style.viewTransitionName = "none"));
    n.querySelectorAll("img").forEach((img) => { img.loading = "eager"; img.draggable = false; });
    n.querySelectorAll("a, button").forEach((e) => e.setAttribute("tabindex", "-1"));
    return n;
  }
  function build() {
    const vw = section.clientWidth, vh = section.clientHeight;
    const small = innerWidth < 760;
    TW = small ? 220 : Math.round(Math.min(430, Math.max(300, vw * 0.26)));
    TH = Math.round(TW / 1.55);
    const gap = small ? 16 : 26;
    GX = TW + gap; GY = TH + gap;
    R = small ? 1e5 : Math.max(1100, vw * 0.85);                   // phones: a flat, slow drift
    const cols = Math.ceil((vw * (small ? 1.2 : 1.35)) / GX) + 1, rows = Math.ceil((vh * (small ? 1.2 : 1.35)) / GY) + 1;
    WX = cols * GX; WY = rows * GY;
    // Tiles render at one fixed size (the covers' desktop layout) and are scaled to TW.
    cg.style.setProperty("--tw", `${BASE}px`); cg.style.setProperty("--th", `${Math.round(BASE / 1.55)}px`);
    world.textContent = "";
    tiles = [];
    // Pick each tile's cover so copies of the same one sit as far apart as possible on screen. Distances are
    // measured in pixels on the wrapping grid (rows are shorter than columns are wide, and the seams count),
    // then a few passes move any tile whose copies are still close.
    const slots = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) slots.push({ r, c, k: -1, x: c * GX + (r % 2) * GX * 0.5, y: r * GY });
    const D = slots.map((t) => slots.map((o) => {
      let dx = Math.abs(t.x - o.x) % WX, dy = Math.abs(t.y - o.y) % WY;
      return Math.hypot(Math.min(dx, WX - dx), Math.min(dy, WY - dy)) / GX;
    }));
    // Light covers stand out on the dark field, so their copies are kept twice as far apart.
    const spread = src.map((t) => (t.cover.classList.contains("mcv--light") ? 2 : 1));
    const crowd = (i, k) => { let p = 0; slots.forEach((o, j) => { if (j !== i && o.k === k) { const d = D[i][j] / spread[k]; if (d < 4) p += 1 / d ** 4; } }); return p; };
    const used = new Array(N).fill(0);
    slots.forEach((t, i) => {
      let best = 0, bs = Infinity;
      for (let k = 0; k < N; k++) { const sc = crowd(i, k) + 1e-6 * used[k]; if (sc < bs) { bs = sc; best = k; } }
      t.k = best; used[best]++;
    });
    for (let pass = 0; pass < 6; pass++) slots.forEach((t, i) => {
      let best = t.k, bs = crowd(i, t.k);
      for (let k = 0; k < N; k++) { const sc = crowd(i, k); if (sc < bs - 1e-12) { bs = sc; best = k; } }
      t.k = best;
    });
    for (const { r, c, k } of slots) {
      const a = document.createElement("a");
      a.className = "nb-cg__tile"; a.href = src[k].href; a.tabIndex = -1; a.draggable = false;
      const m = document.createElement("span"); m.className = "nb-cg__media";
      m.append(cloneCover(src[k].cover)); a.append(m); world.append(a);
      tiles.push({ el: a, x: c * GX + (r % 2) * GX * 0.5, y: r * GY, pe: "" });
    }
    built = true;
    place();
  }
  const wrap = (v, m) => ((v % m) + m) % m;
  function place() {
    const S = section.getBoundingClientRect(), C = section.querySelector(".nb-finale__copy").getBoundingClientRect();
    // The card's box, in section-centre coordinates: tiles whose centre falls inside it stay unclickable.
    const bx = C.width / 2 + TW * 0.35, by = C.height / 2 + TH * 0.35, cy0 = C.top + C.height / 2 - (S.top + S.height / 2);
    const scrollShift = (S.top + S.height / 2 - innerHeight / 2) * 0.12;   // a touch of parallax with the scroll
    for (const t of tiles) {
      const X0 = wrap(t.x - ox, WX) - WX / 2, Y0 = wrap(t.y - oy + scrollShift, WY) - WY / 2;
      // The dome: positions follow a sphere's surface seen from above (they bunch up and shrink toward the
      // edges). Every tile stays in one plane, so tiles never cut through each other.
      const ax = X0 / R, ay = Y0 / R;
      const X = R * Math.sin(ax), Y = R * Math.sin(ay), sc = Math.cos(ax) * Math.cos(ay) ** 0.6;
      t.el.style.transform = `translate3d(${X.toFixed(1)}px, ${Y.toFixed(1)}px, 0) scale(${(sc * TW / BASE).toFixed(4)})`;
      const pe = Math.abs(X) < bx && Math.abs(Y - cy0) < by ? "none" : "";
      if (pe !== t.pe) { t.pe = pe; t.el.style.pointerEvents = pe; }
    }
    world.style.transform = `rotateX(${(16 + py * 2).toFixed(2)}deg) rotateY(${(px * 2.5).toFixed(2)}deg)`;
  }
  function frame(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
    ox += 11 * dt; oy += 4.5 * dt;                                   // slow, ambient drift
    px += (tpx - px) * Math.min(1, dt * 2); py += (tpy - py) * Math.min(1, dt * 2);
    place();
    loop();
  }
  const loop = () => { if (!raf && visible && !document.hidden && !reduce) raf = requestAnimationFrame(frame); };
  section.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    const S = section.getBoundingClientRect();
    tpx = (e.clientX - S.left) / S.width - 0.5; tpy = (e.clientY - S.top) / S.height - 0.5;
  }, { passive: true });
  section.addEventListener("pointerleave", () => { tpx = tpy = 0; });
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !built) build();
    if (visible) { cg.classList.add("is-on"); last = performance.now(); loop(); }
    else { cancelAnimationFrame(raf); raf = 0; }
  }, { rootMargin: "20% 0px" }).observe(section);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { last = performance.now(); loop(); } });
  addEventListener("scroll", () => { if (built && reduce && visible) place(); }, { passive: true });
  let rt = 0;
  addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { if (built) build(); }, 200); });
})();

/* ---------------------------------------------------------------- B. Black hole dive into the resume */
(() => {
  const html = document.documentElement;
  const outro = document.querySelector("[data-open]");
  const hole = document.querySelector(".nb-hole");
  if (!outro || !hole) return;
  const foot = outro.querySelector(".nb-foot");
  const canvas = hole.querySelector(".nb-hole__canvas");
  const end = hole.querySelector(".nb-hole__end");
  const pill = outro.querySelector(".nb-open-pill");
  const URL = pill.getAttribute("href");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fromResume = location.hash === "#from-resume";
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const absTop = () => outro.getBoundingClientRect().top + scrollY;
  const cleanHash = () => { if (location.hash === "#from-resume") history.replaceState(null, "", location.pathname + location.search); };

  if (reduce) {
    // No dive: the pill opens the resume; back from it, land at the footer.
    if (fromResume) { history.scrollRestoration = "manual"; addEventListener("load", () => { scrollTo(0, absTop()); cleanHash(); }); }
    return;
  }
  html.classList.add("nb-run");

  /* ---- Shader (black-hole-dive): bent rays, a lensed disk, a photon ring; white-hot core, violet outer disk ---- */
  const VERT = "attribute vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }";
  const FRAG = `
    precision highp float;
    uniform vec2 uRes, uLook; uniform float uTime, uDist, uTilt, uFade, uFocal, uAim;
    uniform vec3 uBg, uHot, uCool;
    #define RIN 2.4
    #define ROUT 11.
    #define STEPS 110
    float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y); }
    float fbm(vec2 p) { float v = 0., a = .5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 17.1; a *= .5; } return v; }
    float profile(float r) { return smoothstep(RIN - .15, RIN + .5, r) * smoothstep(ROUT, RIN + 1., r) * pow(RIN / r, 1.6); }
    vec4 disk(vec3 hit, float r, vec3 v) {
      float omega = 2.2 * pow(r, -1.5);
      float a = atan(hit.z, hit.x) + uTime * omega;
      vec2 cs = vec2(cos(a), sin(a));
      float rings = noise(vec2(r * 6.5, 0.)) * .55 + noise(vec2(r * 17., 3.)) * .3;
      float clumps = fbm(cs * 1.6 + vec2(r * 1.4, r * .3));
      float streak = fbm(vec2(r * 9., 0.) + cs * 2.4);
      float dens = clamp(.25 + rings * .8 + (clumps - .45) * 1.2 + (streak - .5) * .7, 0., 1.4);
      float prof = profile(r);
      vec3 tang = normalize(vec3(-hit.z, 0., hit.x));
      float beta = min(.62, sqrt(.5 / max(r - 1., .1)));
      float cosT = dot(tang, -normalize(v));
      float g = sqrt(1. - beta * beta) / (1. - beta * cosT);
      float boost = clamp(pow(g, 3.2), .08, 5.);
      float grav = sqrt(max(0., 1. - 1. / r));
      float I = prof * dens * boost * grav * 2.1;
      vec3 c = mix(uCool, uHot, clamp(prof * 1.3 + boost * .12, 0., 1.)) * I;
      return vec4(c, clamp(prof * (.55 + dens * .6), 0., .96));
    }
    vec3 stars(vec3 d) {
      vec2 s = vec2(atan(d.z, d.x), asin(clamp(d.y, -1., 1.)));
      vec3 c = vec3(0.);
      for (int k = 0; k < 2; k++) {
        float sc = k == 0 ? 60. : 140.;
        vec2 g = s * sc, id = floor(g), f = fract(g) - .5;
        float h = hash(id + float(k) * 31.7);
        vec2 o = (vec2(hash(id + 4.1), hash(id + 9.3)) - .5) * .6;
        float star = smoothstep(.09, 0., length(f - o)) * step(.9, h);
        float tw = .65 + .35 * sin(uTime * (1. + h * 3.) + h * 40.);
        c += vec3(star * tw * (k == 0 ? .9 : .45) * (h - .88) * 9.);
      }
      return c;
    }
    void main() {
      vec2 uv = (gl_FragCoord.xy - .5 * uRes) / uRes.y;
      float roll = -.13;
      uv = mat2(cos(roll), sin(roll), -sin(roll), cos(roll)) * uv;
      float yaw = uLook.x, pitch = uTilt + uLook.y;
      vec3 ro = uDist * vec3(sin(yaw) * cos(pitch), sin(pitch), -cos(yaw) * cos(pitch));
      vec3 fw = normalize(vec3(0., -uAim * uDist * 1.3, 0.) - ro), rt = normalize(cross(vec3(0., 1., 0.), fw)), up = cross(fw, rt);
      vec3 rd = normalize(fw * uFocal + rt * uv.x + up * uv.y);
      vec3 p = ro, v = rd;
      vec3 hv = cross(p, v);
      float h2 = dot(hv, hv);
      vec3 col = vec3(0.); float alpha = 0., haze = 0.;
      bool hole = false;
      float far = max(uDist * 1.3, 32.);
      for (int i = 0; i < STEPS; i++) {
        float r = length(p);
        float dt = clamp(.085 * r, .02, 2.6);
        v += -1.5 * h2 * p / pow(r, 5.) * dt;
        vec3 pn = p + v * dt;
        if (p.y * pn.y < 0.) {
          vec3 hit = mix(p, pn, p.y / (p.y - pn.y));
          float rr = length(hit.xz);
          if (rr > RIN - .2 && rr < ROUT) { vec4 d = disk(hit, rr, v); col += (1. - alpha) * d.rgb; alpha += (1. - alpha) * d.a; }
        }
        float rq = length(pn.xz);
        haze += exp(-abs(pn.y) * 3.5) * profile(rq) * dt;
        p = pn;
        float rn = length(p);
        if (rn < 1.) { hole = true; break; }
        if (alpha > .97) break;
        if (rn > far && dot(p, v) > 0.) break;
      }
      float b = sqrt(h2);
      float ring = exp(-abs(b - 2.6) * 26.) * .9 + exp(-abs(b - 2.6) * 5.) * .12;
      vec3 bg = hole ? vec3(0.) : stars(normalize(v));
      col += (1. - alpha) * (bg + uHot * ring);
      col += uHot * haze * .05 * (1. - alpha * .6);
      col = 1. - exp(-col * 1.35);
      col = pow(col, vec3(.95));
      vec2 q = gl_FragCoord.xy / uRes - .5;
      col *= 1. - dot(q, q) * .55;
      col += (hash(gl_FragCoord.xy + fract(uTime) * 71.) - .5) * .025;
      col = mix(col, uBg, uFade);
      gl_FragColor = vec4(max(col, 0.), 1.);
    }`;

  let gl = null, prog = null, U = {}, quality = 1, slow = 0, frames = 0;
  function makeGL() {
    if (gl) return true;
    gl = canvasRef.getContext("webgl", { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" });
    if (!gl) return false;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { prog = null; return false; }
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "a");
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    ["uRes", "uLook", "uTime", "uDist", "uTilt", "uFade", "uFocal", "uAim", "uBg", "uHot", "uCool"].forEach((n) => (U[n] = gl.getUniformLocation(prog, n)));
    gl.uniform3fv(U.uBg, [0.03, 0.027, 0.04]); gl.uniform3fv(U.uHot, [0.98, 0.97, 0.94]); gl.uniform3fv(U.uCool, [0.5, 0.42, 0.82]);
    resize();
    return true;
  }
  function dropGL() {
    if (!gl) return;
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    gl = null; prog = null;
    const fresh = canvas.cloneNode(false); canvas.replaceWith(fresh); canvasRef = fresh;
  }
  let canvasRef = canvas;
  function resize() {
    if (!gl) return;
    const dpr = Math.min(1.5, devicePixelRatio || 1);
    canvasRef.width = Math.round(innerWidth * dpr * quality); canvasRef.height = Math.round(innerHeight * dpr * quality);
    gl.viewport(0, 0, canvasRef.width, canvasRef.height);
  }

  /* ---- Scroll → progress. q: 0 at the footer, 1 at the end of the run. The dive uses d = (q − .1) / .86. ---- */
  const run = () => Math.max(1, outro.offsetHeight - innerHeight);
  const readQ = () => clamp((scrollY - absTop()) / run());
  let target = readQ(), shown = target, armed = false, going = false, tween = null;
  const look = { x: 0, y: 0, tx: 0, ty: 0 };
  let time = 3, raf = 0, last = 0, near = false;
  const START_R = 24, radiusAt = (p) => START_R * Math.pow(1 / START_R, Math.pow(clamp(p / 0.76), 1.25));

  function render(q) {
    // The footer gives way, the hole comes up behind it.
    html.style.setProperty("--nb-p", clamp(q / 0.12).toFixed(4));
    const away = smooth(0.06, 0.26, q);
    foot.style.opacity = (1 - away).toFixed(3);
    foot.style.filter = away > 0.01 ? `blur(${(away * 10).toFixed(1)}px)` : "";
    foot.style.transform = away > 0.001 ? `scale(${(1 - away * 0.06).toFixed(4)})` : "";
    const on = q > 0.004;
    hole.classList.toggle("is-on", on);
    hole.style.opacity = smooth(0.02, 0.2, q).toFixed(3);
    const p = clamp((q - 0.1) / 0.86);
    const e = smooth(0.68, 0.84, p) * (going ? 0 : 1);
    end.style.opacity = e.toFixed(3);
    end.style.filter = `blur(${((1 - e) * 16).toFixed(1)}px)`;
    end.style.transform = `scale(${(1.06 - e * 0.06).toFixed(4)})`;
    if (!on || !prog) return;
    const r = radiusAt(p);
    gl.uniform2f(U.uRes, canvasRef.width, canvasRef.height);
    gl.uniform2f(U.uLook, look.x, look.y);
    gl.uniform1f(U.uTime, time);
    gl.uniform1f(U.uDist, Math.max(1.12, r));
    gl.uniform1f(U.uTilt, 0.13 + 0.34 * smooth(0.1, 0.55, p));
    gl.uniform1f(U.uFocal, 1.55 - 0.75 * smooth(0.12, 0.55, p));
    gl.uniform1f(U.uAim, smooth(0.2, 0.5, p));
    gl.uniform1f(U.uFade, smooth(0.48, 0.66, p));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function frame(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now; time += dt;
    look.tx = Math.sin(time * 0.23) * 0.05; look.ty = Math.sin(time * 0.31) * 0.02;
    const k = 1 - Math.pow(0.004, dt);
    look.x += (look.tx - look.x) * k * 0.5; look.y += (look.ty - look.y) * k * 0.5;
    if (tween) {
      const t = clamp((now - tween.t0) / tween.dur), ez = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      shown = tween.from + (tween.to - tween.from) * ez;
      if (t >= 1) { const done = tween.done; tween = null; done?.(); }
    } else {
      shown += (target - shown) * k;
      if (Math.abs(target - shown) < 1e-4) shown = target;
    }
    render(shown);
    if (prog && dt > 0.036) slow++; frames++;
    if (frames > 60) { if (slow > 40 && quality > 0.5) { quality = Math.max(0.5, quality * 0.75); resize(); } frames = slow = 0; }
    if (!going && !tween && target >= 0.985 && armed && shown > 0.95) openPage();
    loop();
  }
  // Runs only while the hole has something to show: nothing is drawn before the scroll reaches the outro.
  const active = () => tween || shown > 0.001 || target > 0.001;
  const loop = () => { if (!raf && active() && !document.hidden) raf = requestAnimationFrame(frame); };
  function wake() { if (!raf) last = performance.now(); loop(); }

  function onScroll() {
    target = readQ();
    if (target < 0.9) armed = true;                 // only a real scroll through the run opens it
    wake();
  }
  function openPage(e) {
    if (e) e.preventDefault();
    if (going) return;
    if (!prog) { location.href = URL; return; }
    const go = () => {
      going = true;                                 // the line fades out, the screen is pure black: a clean hand-off
      hole.classList.add("is-going");
      render(1);
      setTimeout(() => { location.href = URL; }, 420);
    };
    if (shown < 0.95) tween = { from: shown, to: 1, t0: performance.now(), dur: 1800, done: go };
    else go();
    wake();
  }
  // The reader takes over from the pull-back as soon as they scroll themselves (not on our own scrollTo).
  const takeOver = () => { if (tween && tween.soft) { tween = null; wake(); } };
  ["wheel", "touchmove", "keydown"].forEach((ev) => addEventListener(ev, takeOver, { passive: true }));
  pill.addEventListener("click", openPage);
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", () => { resize(); onScroll(); });
  document.addEventListener("visibilitychange", wake);
  addEventListener("pageshow", (e) => {
    if (!e.persisted) return;                       // back from the resume via the browser: reset the hand-off
    going = false; tween = null; hole.classList.remove("is-going"); target = readQ(); shown = target; armed = target < 0.9; render(shown); wake();
  });
  // The WebGL context lives only while the footer is near.
  new IntersectionObserver(([e]) => {
    near = e.isIntersecting;
    if (near) { makeGL(); wake(); }
    else if (!tween && shown < 0.001) dropGL();
  }, { rootMargin: "100% 0px" }).observe(outro);

  // Back from the resume: land at the footer with the screen dark, then pull back out of the hole.
  if (fromResume) {
    history.scrollRestoration = "manual";
    hole.classList.add("is-on");
    hole.style.opacity = "1";
    const land = () => {
      scrollTo({ top: absTop(), behavior: "instant" });
      target = readQ(); armed = true;
      makeGL();
      shown = 1; render(1);
      end.style.opacity = "0";
      tween = { from: 1, to: target, t0: performance.now() + 150, dur: 3200, soft: true };
      requestAnimationFrame(() => html.classList.remove("nb-from-resume"));
      cleanHash();
      wake();
    };
    if (document.readyState === "complete") land(); else addEventListener("load", () => requestAnimationFrame(land), { once: true });
  }
  render(shown);
})();
