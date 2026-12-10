/* Agent A · Selected work: portal work carousel + cursor label marquee.
   Motion: the stage pins; each case owns 1.3 viewports of (smoothed) scroll. After a calm hold, the next case
   opens as one iris: a perfect circle (clip-path) grows from the poster centre on a sine ease over ~53 vh, the
   incoming cover settles from 1.15 to 1 inside it, the outgoing one eases back a touch outside it, and the
   caption leaves early and rises back in once the circle is mostly open. Behind them a single WebGL canvas
   gently twirls both cases' real screens (one context, released when the section is far).
   Without motion the list is a plain grid of covers. The cursor label shows each case's services on hover
   (covers here and the More work strip). */
(() => {
  const html = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(hover: hover) and (pointer: fine)");

  /* ================= Cursor label marquee ================= */
  const label = (() => {
    const OFFSET = [16, 20], LERP = 13, SPEED = 38, MAX_W = 260, MIN_W = 96;
    const pill = document.createElement("div");
    pill.className = "cl-pill"; pill.setAttribute("aria-hidden", "true");
    pill.innerHTML = '<div class="cl-pill__scale"><div class="cl-pill__body"><i class="cl-pill__dot"></i><div class="cl-pill__win"></div></div></div>';
    document.body.append(pill);
    const body = pill.querySelector(".cl-pill__body"), win = pill.querySelector(".cl-pill__win");
    const pos = { x: -300, y: -300, tx: -300, ty: -300 };
    let current = null, row = null, setW = 0, offset = 0, pillW = 160, raf = 0, last = 0, hideAt = 0;
    const esc = (s) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
    function makeRow(text) {
      const r = document.createElement("div"); r.className = "cl-pill__row is-below";
      const set = `<span class="cl-pill__set">${text.split(",").map((s) => esc(s.trim())).join("<i>·</i>")}<i>·</i></span>`;
      r.innerHTML = `<div class="cl-pill__track">${set}${reduce ? "" : set}</div>`;
      return r;
    }
    function show(item) {
      if (item === current || !item?.dataset.label) return;
      const first = !current;
      current = item;
      const next = makeRow(item.dataset.label);
      win.append(next);
      const w = next.querySelector(".cl-pill__set").offsetWidth;
      if (row) { const old = row; old.classList.add("is-out"); setTimeout(() => old.remove(), 450); }
      row = next; setW = w; offset = 0;
      const winW = reduce ? Math.min(w, 420) : Math.round(Math.max(MIN_W, Math.min(MAX_W, w * 0.78)));
      win.style.setProperty("--w", `${winW}px`); pillW = winW + 40;
      void next.offsetWidth; next.classList.remove("is-below");
      if (first) { pos.x = pos.tx; pos.y = pos.ty; pill.classList.add("is-on"); }
      else if (!reduce) body.animate([{ transform: "scale(1)" }, { transform: "scale(.94)", offset: 0.35 }, { transform: "scale(1)" }], { duration: 650, easing: "cubic-bezier(.45, 0, .25, 1)" });
      run();
    }
    function hide() { if (!current) return; current = null; pill.classList.remove("is-on"); hideAt = performance.now(); }
    function aim(e) {
      pos.tx = Math.min(e.clientX + OFFSET[0], innerWidth - pillW - 8);
      pos.ty = Math.min(e.clientY + OFFSET[1], innerHeight - 42);
    }
    function frame(t) {
      raf = 0;
      const dt = Math.min(0.05, (t - (last || t)) / 1000); last = t;
      const k = reduce ? 1 : 1 - Math.exp(-dt * LERP);
      pos.x += (pos.tx - pos.x) * k; pos.y += (pos.ty - pos.y) * k;
      pill.style.transform = `translate3d(${pos.x.toFixed(2)}px, ${pos.y.toFixed(2)}px, 0)`;
      if (row && !reduce && setW) { offset = (offset + SPEED * dt) % setW; row.firstChild.style.transform = `translate3d(${-offset.toFixed(2)}px, 0, 0)`; }
      // keep running while shown, and a moment after hiding so the scale-out can follow the pointer
      if (current || performance.now() - hideAt < 500) run();
    }
    function run() { if (!raf && !document.hidden) { if (!last) last = performance.now(); raf = requestAnimationFrame(frame); } }
    document.addEventListener("visibilitychange", () => { last = 0; run(); });
    let hoverEl = null;
    document.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse" || !fine.matches) return;
      aim(e);
      const el = e.target.closest?.("[data-label]");
      const ok = el && !el.closest(".is-dragging") && getComputedStyle(el).pointerEvents !== "none";
      hoverEl = ok ? el : null;
      if (ok) show(el); else hide();
      if (current) run();
    }, { passive: true });
    document.addEventListener("pointerleave", hide);
    addEventListener("blur", hide);
    return { show, hide, get hovered() { return hoverEl; }, refreshAt(x, y) { const el = document.elementFromPoint(x, y)?.closest("[data-label]"); if (el && current) show(el); else if (!el) hide(); } };
  })();
  window.NextACursorLabel = label;

  /* ================= Portal work carousel ================= */
  const track = document.querySelector("[data-pw]");
  if (!track) return;
  const stage = track.querySelector(".pw-stage");
  const lis = [...track.querySelectorAll(".pw-work")];
  const N = lis.length;
  if (!N || reduce || !html.classList.contains("motion")) return; // the plain grid is the whole experience

  const works = lis.map((li) => ({
    li,
    cover: li.querySelector(".pw-cover"),
    img: li.querySelector(".pc-main img"),
    hue: getComputedStyle(li).getPropertyValue("--case-hue").trim() || "#5b22a6",
    meta: li.querySelector(".pw-meta"),
    href: li.querySelector(".pw-cover").getAttribute("href"),
  }));
  works.forEach((w) => { const h = w.hue.replace("#", ""); const n = parseInt(h, 16); w.rgb = [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; });
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const inOut = (t) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(t)); // sine in-out: no burst in the middle
  const outCubic = (t) => 1 - Math.pow(1 - clamp(t), 3);
  // Finale: after the last case, FORM_A of hold, then the cover turns and deals the five cards over FORM_LEN,
  // then the formed grid holds for FORM_HOLD before the stage unpins.
  const FORM_A = 0.2, FORM_LEN = 1.5, FORM_HOLD = 0.5;
  const TAIL = FORM_A + FORM_LEN + FORM_HOLD;
  // Each case owns STEP_VH of scroll (about one viewport): a short hold, then the iris opens over OPEN_B − OPEN_A of it.
  const STEP_VH = 0.72, OPEN_A = 0.1, OPEN_B = 0.84, INTRO_A = 0.16; // iris ≈ 53 vh, short hold, ~¾ vh per case
  const CAP_OUT = 0.3, CAP_IN = 0.7; // old caption leaves early; the new one arrives once the circle is mostly open
  const ring = stage.querySelector(".pw-ring"), intro = stage.querySelector(".pw-intro");
  const count = stage.querySelector(".pw-count b"), caption = stage.querySelector(".pw-caption");
  const openBtn = stage.querySelector("[data-pw-open]");
  const btnNext = stage.querySelector('[data-go="1"]'), btnPrev = stage.querySelector('[data-go="-1"]');
  const canvas = stage.querySelector(".pw-swirl");
  const indexNav = stage.querySelector("[data-pw-index]"), skip = stage.querySelector("[data-pw-skip]");
  const indexBtns = works.map((w, i) => {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = String(i + 1).padStart(2, "0");
    b.setAttribute("aria-label", `Jump to ${w.meta.querySelector(".pw-name").textContent}`);
    indexNav?.append(b);
    return b;
  });

  // Keyboard users never land on the hidden meta links; the visible poster and the actions carry focus.
  works.forEach((w) => w.meta.querySelectorAll("a").forEach((a) => a.setAttribute("tabindex", "-1")));

  /* ---------- Swirl: one canvas, both layers (outside / inside the portal circle) ---------- */
  const FRAG = `
    precision mediump float;
    uniform sampler2D uA, uB; uniform vec3 uHueA, uHueB; uniform vec2 uRes, uC; uniform float uR, uTwA, uTwB, uDimA, uDimB, uTime, uShowB;
    vec3 swirl(sampler2D tex, vec3 hue, vec2 p, float twist, float A) {
      float hs = max(1., A / 1.6) * 1.15;
      float r = length(p);
      float a = twist * pow(max(0., 1. - r / (.9 * max(A, 1.))), 2.) + uTime * .05;
      vec3 col = vec3(0.);
      for (int i = 0; i < 7; i++) {
        float k = (float(i) - 3.) * (.045 + abs(twist) * .02);
        float ang = a + k;
        vec2 q = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * p;
        vec2 uv = q / vec2(hs * 1.6, hs) + .5;
        col += texture2D(tex, vec2(uv.x, 1. - uv.y), 2.4).rgb;
      }
      col /= 7.;
      float lum = dot(col, vec3(.3, .59, .11));
      // Sober palette: a neutral smear for every case, so the stage never changes colour.
      col = mix(col, lum * vec3(.92, .91, .89), .82);
      return col * (1. - .6 * smoothstep(.3, 1.1, r));
    }
    void main() {
      float A = uRes.x / uRes.y;
      vec2 p = (gl_FragCoord.xy - uC) / uRes.y;
      float d = length(gl_FragCoord.xy - uC);
      vec3 col = swirl(uA, uHueA, p, uTwA, A) * uDimA;
      if (uShowB > .5 && d < uR) col = swirl(uB, uHueB, p, uTwB, A) * uDimB;
      col *= .97 + .03 * sin(gl_FragCoord.x * 1.4);
      gl_FragColor = vec4(col, 1.);
    }`;
  const VERT = "attribute vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }";
  const pot = document.createElement("canvas"); pot.width = pot.height = 512;
  const potCtx = pot.getContext("2d");
  let U = {}, tex = [], CW = 0, CH = 0, glFailed = false;
  const SC = 0.5;
  const sources = works.map((w) => { const im = new Image(); im.decoding = "async"; im.src = w.img.currentSrc || w.img.src; return im; });
  const ctx = window.NextAGL ? window.NextAGL.managed(canvas, {
    section: track, margin: "40% 0px",
    setup(gl) {
      const prog = window.NextAGL.program(gl, VERT, FRAG);
      if (!prog) return false;
      window.NextAGL.fullscreen(gl, prog);
      U = {};
      ["uA", "uB", "uHueA", "uHueB", "uRes", "uC", "uR", "uTwA", "uTwB", "uDimA", "uDimB", "uTime", "uShowB"].forEach((n) => (U[n] = gl.getUniformLocation(prog, n)));
      gl.uniform1i(U.uA, 0); gl.uniform1i(U.uB, 1);
      tex = works.map((w, i) => {
        const t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        const fill = () => {
          potCtx.fillStyle = w.hue; potCtx.fillRect(0, 0, 512, 512);
          const im = sources[i];
          if (im.complete && im.naturalWidth) potCtx.drawImage(im, 0, 0, 512, 512);
          gl.bindTexture(gl.TEXTURE_2D, t);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pot);
          gl.generateMipmap(gl.TEXTURE_2D);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
        };
        fill();
        if (!(sources[i].complete && sources[i].naturalWidth)) sources[i].addEventListener("load", () => { if (ctx.gl === gl) { fill(); render(time); } }, { once: true });
        return t;
      });
      CW = CH = 0;
      return true;
    },
    onReady() { stage.classList.remove("no-gl"); resize(); render(time); loop(); },
    onLost() { /* layers keep working; the canvas just stops drawing */ },
    onFail() { glFailed = true; stage.classList.add("no-gl"); },
  }) : null;
  if (!ctx) stage.classList.add("no-gl");

  /* ---------- Layout ---------- */
  let W = 0, H = 0, R0 = 0, RF = 0, CX = 0, CY = 0, STEP = 0, PW = 0;
  const form = stage.querySelector("[data-pw-form]");
  const fcards = form ? [...form.querySelectorAll(".ci-card")] : [];
  const formLabel = form?.querySelector(".pw-form__label");
  const pwTop = stage.querySelector(".pw-top"), pwUi = stage.querySelector(".pw-ui");
  const TILT = [-7, 5, -3, 8, -5];
  let homes = [], lastF = -1;
  if (form) { form.hidden = false; form.inert = true; }
  function measureForm() {
    if (!form) return;
    fcards.forEach((c) => { c.style.transform = ""; });
    const sr = stage.getBoundingClientRect();
    homes = fcards.map((c) => { const r = c.getBoundingClientRect(); return { x: r.left - sr.left + r.width / 2, y: r.top - sr.top + r.height / 2, w: r.width }; });
    lastF = -1;
  }
  function resize() {
    W = stage.clientWidth; H = stage.clientHeight;
    const phone = W < 761;
    // Poster: as large as the room between the top bar and the caption allows.
    const top = phone ? 112 : Math.max(120, H * 0.15);
    const bottom = phone ? 250 : Math.max(190, H * 0.26);
    const room = Math.max(160, H - top - bottom);
    const ratio = phone ? 4 / 5 : 16 / 10;
    const pw = Math.min(phone ? W - 28 : W < 1100 ? W - 48 : W * 0.66, room * ratio, 1060);
    CY = top + room / 2; PW = pw;
    stage.style.setProperty("--pw-w", `${Math.round(pw)}px`);
    stage.style.setProperty("--pw-cy", `${Math.round(CY)}px`);
    works.forEach((w) => { w.cover.style.aspectRatio = phone ? "4 / 5" : ""; });
    CX = W / 2;
    R0 = Math.max(64, Math.min(W, H) * 0.16);
    RF = Math.hypot(Math.max(CX, W - CX), Math.max(CY, H - CY)) + 30;
    STEP = innerHeight * STEP_VH;
    track.style.height = `${(N + TAIL) * STEP + innerHeight}px`;
    measureForm();
    const gl = ctx?.gl;
    if (gl) {
      const cw = Math.round(W * SC), ch = Math.round(H * SC);
      if (cw !== CW || ch !== CH) { CW = cw; CH = ch; canvas.width = cw; canvas.height = ch; gl.viewport(0, 0, cw, ch); }
    }
  }

  let target = 0, pos = 0, vel = 0, shown = -2;
  const readScroll = () => { if (!STEP) return; const r = track.getBoundingClientRect(); const t = -r.top / STEP; if (Number.isFinite(t)) target = clamp(t, 0, N + TAIL); };
  const tilt = { x: 0, y: 0, tx: 0, ty: 0 };

  // Caption: leaves (fades up) while the circle opens, then the next one rises in with a soft stagger.
  let capHidden = false;
  function setCaption(i, hidden) {
    if (i !== shown) {
      const prev = shown; shown = i;
      const w = works[Math.max(0, i)];
      if (i < 0) {
        caption.innerHTML = `<p class="pw-num">Selected work</p><h3 class="pw-name">Five cases</h3><p class="pw-desc">Two multi-role B2B platforms, a staffing marketplace, a time and attendance redesign in progress, and the design system behind them.</p>`;
      } else {
        const m = w.meta;
        caption.innerHTML = `${m.querySelector(".pw-num").outerHTML}${m.querySelector(".pw-name").outerHTML}${m.querySelector(".pw-desc").outerHTML}${m.querySelector(".pw-chips").outerHTML}`;
      }
      if (prev !== -2) { caption.classList.add("is-pre"); void caption.offsetWidth; }
      count.textContent = String(Math.max(1, i + 1)).padStart(2, "0");
      openBtn.href = w.href;
      openBtn.setAttribute("aria-label", `Open ${w.meta.querySelector(".pw-name").textContent} case study`);
      const atStart = i < 0, atEnd = i >= N - 1;
      btnPrev.disabled = atStart; btnNext.disabled = atEnd;
      works.forEach((x, k) => x.li.classList.toggle("is-live", k === i));
      indexBtns.forEach((b, k) => b.setAttribute("aria-current", String(k === Math.max(0, i))));
      if (prev !== -2 && label.hovered?.classList.contains("pw-cover")) { if (i >= 0) label.show(works[i].cover); else label.hide(); }
      if (glFailed || !ctx?.gl) stage.style.setProperty("--cur-hue", w.hue);
    }
    if (hidden !== capHidden || (!hidden && caption.classList.contains("is-pre"))) {
      capHidden = hidden;
      caption.classList.toggle("is-leaving", hidden);
      if (!hidden) caption.classList.remove("is-pre");
    }
  }

  function draw(k, R, isIntro, u, time) {
    const gl = ctx?.gl;
    if (!gl) return;
    const a = Math.max(0, k - 1), b = k;
    if (!works[a] || !works[b] || !tex[a] || !tex[b]) return;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex[a]);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex[b]);
    gl.uniform3fv(U.uHueA, works[a].rgb); gl.uniform3fv(U.uHueB, works[b].rgb);
    gl.uniform2f(U.uRes, CW, CH);
    gl.uniform2f(U.uC, CX * SC, (H - CY) * SC);
    gl.uniform1f(U.uR, R * SC);
    // Gentle twist only: the background breathes, it never warps around the opening.
    gl.uniform1f(U.uTwA, isIntro ? 2 + Math.sin(time * 0.3) * 0.25 : 1.2 + u * 0.6);
    gl.uniform1f(U.uTwB, (1 - u) * 1.4 + 0.4);
    gl.uniform1f(U.uDimA, isIntro ? 0.34 : 0.5 - u * 0.14);
    gl.uniform1f(U.uDimB, 0.5);
    gl.uniform1f(U.uTime, time);
    gl.uniform1f(U.uShowB, R > 0.5 ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // The finale: f 0 → .32 the last cover turns edge-on while the case UI fades; .3 → .42 the deck turns in at the
  // same spot; .4 → 1 the cards deal out to their places, one after the other.
  function renderForm(f, tiltT) {
    if (!form || (f === 0 && lastF === 0)) return;
    lastF = f;
    const spin = inOut(f / 0.32);
    const last = works[N - 1];
    if (f > 0) {
      last.cover.style.transform = `${tiltT} rotateY(${(spin * 90).toFixed(2)}deg) scale(${(1 - 0.3 * spin).toFixed(4)})`;
      last.cover.style.opacity = spin > 0.97 ? "0" : "1";
    }
    last.cover.style.pointerEvents = f > 0 ? "none" : "";
    const ui = 1 - smooth(0, 0.22, f);
    [pwTop, pwUi].forEach((el) => { if (!el) return; el.style.opacity = ui.toFixed(3); el.style.visibility = ui < 0.02 ? "hidden" : ""; });
    if (canvas) canvas.style.opacity = (1 - 0.55 * smooth(0, 0.6, f)).toFixed(3);
    form.style.visibility = f > 0.3 ? "" : "hidden";
    if (formLabel) formLabel.style.opacity = smooth(0.78, 1, f).toFixed(3);
    const turn = inOut((f - 0.3) / 0.12);
    fcards.forEach((c, i) => {
      const h = homes[i];
      if (!h) return;
      const d = outCubic((f - 0.4 - i * 0.06) / 0.36), k = 1 - d;
      const s0 = clamp((PW * 0.42) / h.w, 1, 2.2);
      const dx = (CX - h.x) * k, dy = (CY - h.y) * k + (i - 2) * 5 * k;
      c.style.transform = `perspective(1400px) translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) rotateY(${(-90 * (1 - turn)).toFixed(2)}deg) rotate(${(TILT[i] * k).toFixed(2)}deg) scale(${(1 + (s0 - 1) * k).toFixed(4)})`;
      c.style.zIndex = d < 1 ? String(10 - i) : "";
    });
    const formed = f >= 0.99;
    if (formed !== form.classList.contains("is-formed")) { form.classList.toggle("is-formed", formed); form.inert = !formed; }
  }

  let lastK = -9, ringMode = "";
  function render(time) {
    if (!Number.isFinite(pos)) pos = Number.isFinite(target) ? target : 0;
    const k = clamp(Math.floor(pos), 0, N - 1), t = pos >= N ? 1 : pos - k;
    const isIntro = k === 0;
    // u: progress of this case's iris (0 closed → 1 fully open), on a long eased range of the scroll.
    const u = clamp((t - (isIntro ? INTRO_A : OPEN_A)) / (OPEN_B - (isIntro ? INTRO_A : OPEN_A)));
    const e = inOut(u);
    const rStart = isIntro ? R0 * 1.35 : 0;
    const R = rStart + (RF - rStart) * e;
    if (k !== lastK) {
      lastK = k;
      works.forEach((w, i) => { w.li.classList.toggle("is-cur", i === k - 1); w.li.classList.toggle("is-next", i === k); });
    }
    const tiltT = `perspective(1400px) rotateX(${tilt.y.toFixed(2)}deg) rotateY(${tilt.x.toFixed(2)}deg)`;
    const cur = works[k - 1], nxt = works[k];
    if (cur) {
      cur.li.style.clipPath = ""; cur.li.style.visibility = "";
      const m = R > 0.5 ? `radial-gradient(circle at ${CX.toFixed(1)}px ${CY.toFixed(1)}px, transparent ${R.toFixed(1)}px, #000 ${(R + 1).toFixed(1)}px)` : "none";
      cur.li.style.webkitMaskImage = m; cur.li.style.maskImage = m;
      // The outgoing case eases back a touch and dims; it never shrinks away.
      cur.cover.style.transform = `${tiltT} scale(${(1 - 0.05 * e).toFixed(4)})`;
      cur.cover.style.opacity = (1 - 0.45 * e).toFixed(3);
    }
    if (nxt) {
      nxt.li.style.webkitMaskImage = ""; nxt.li.style.maskImage = "";
      nxt.li.style.visibility = R > 0.5 ? "" : "hidden";
      nxt.li.style.clipPath = `circle(${R.toFixed(1)}px at ${CX.toFixed(1)}px ${CY.toFixed(1)}px)`;
      // The incoming cover settles from a slight zoom while the circle opens (uniform scale, no warp).
      nxt.cover.style.transform = `${tiltT} scale(${(1.15 - 0.15 * outCubic(u)).toFixed(4)})`;
      nxt.cover.style.opacity = (isIntro ? smooth(0, 0.3, u) : 1).toFixed(3);
    }
    works.forEach((w, i) => { if (i !== k && i !== k - 1) { w.li.style.visibility = ""; w.li.style.clipPath = ""; w.li.style.maskImage = ""; w.li.style.webkitMaskImage = ""; } });
    draw(k, R, isIntro, u, time);
    // Ring: the ticked portal frames the intro; between cases only the thin glowing rim rides the edge.
    const mode = isIntro ? "intro" : "thin";
    if (mode !== ringMode) { ringMode = mode; ring.classList.toggle("is-thin", mode === "thin"); }
    ring.style.setProperty("--r", `${R.toFixed(1)}px`);
    ring.style.opacity = (isIntro ? 1 - smooth(0.02, 0.45, u) : smooth(0, 0.08, u) * (1 - smooth(0.4, 0.75, u))).toFixed(3);
    intro.style.setProperty("--r", `${R.toFixed(1)}px`);
    intro.style.opacity = isIntro ? (1 - smooth(0, 0.28, u)).toFixed(3) : "0";
    // Caption index with a little hysteresis so a resting scroll never flickers between two cases.
    const inAt = shown === k ? CAP_IN - 0.04 : CAP_IN;
    const idx = u >= inAt ? k : k - 1;
    setCaption(idx, u > CAP_OUT && u < inAt);
    renderForm(clamp((pos - N - FORM_A) / FORM_LEN), tiltT);
  }

  let time = 0, last = 0, raf = 0, visible = false;
  function frame(now) {
    raf = 0;
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000) || 0); last = now; time += dt;
    // Critically damped spring on the scroll position: eases in and out of every scroll, so even a fast flick
    // opens the iris as one continuous move.
    const W0 = 6.5;
    vel += (W0 * W0 * (target - pos) - 2 * W0 * vel) * dt; pos += vel * dt;
    if (Math.abs(target - pos) < 1e-4 && Math.abs(vel) < 1e-3) { pos = target; vel = 0; }
    const kk = 1 - Math.pow(0.002, dt);
    tilt.x += (tilt.tx - tilt.x) * kk * 0.4; tilt.y += (tilt.ty - tilt.y) * kk * 0.4;
    render(time);
    loop();
  }
  function loop() { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame); }
  function stop() { cancelAnimationFrame(raf); raf = 0; }

  resize(); readScroll(); pos = target; render(0);
  let rt = 0;
  addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { resize(); readScroll(); render(time); }, 60); });
  addEventListener("scroll", readScroll, { passive: true });
  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : loop()));
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) loop(); else stop(); }).observe(stage);

  addEventListener("pointermove", (e) => {
    if (!visible || e.pointerType !== "mouse") return;
    tilt.tx = (e.clientX / innerWidth - 0.5) * 8; tilt.ty = (e.clientY / innerHeight - 0.5) * -6;
  }, { passive: true });

  // Buttons and focus: glide to a settled case (case i is fully shown at pos = i + 1).
  const stepTop = (i) => track.getBoundingClientRect().top + scrollY + (i + 1) * STEP;
  const settledIndex = () => clamp(Math.round(target) - 1, -1, N - 1);
  const jump = (i) => scrollTo({ top: stepTop(clamp(i, -1, N - 1)), behavior: "smooth" });
  const go = (d) => jump(settledIndex() + d);
  btnNext.addEventListener("click", () => go(1));
  btnPrev.addEventListener("click", () => go(-1));
  indexBtns.forEach((b, i) => b.addEventListener("click", () => jump(i)));
  // Skip: straight to the finale, where all five cases sit as cards.
  skip?.addEventListener("click", (e) => {
    if (!form) return;
    e.preventDefault();
    scrollTo({ top: track.getBoundingClientRect().top + scrollY + (N + FORM_A + FORM_LEN + 0.1) * STEP, behavior: "smooth" });
  });
  // ←/→ step between cases while the pinned stage fills the viewport.
  addEventListener("keydown", (e) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.defaultPrevented) return;
    const a = document.activeElement;
    if (a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.closest("[role='slider'], [role='tablist']"))) return;
    const r = track.getBoundingClientRect();
    if (r.top > 2 || r.bottom < innerHeight - 2) return;
    const d = e.key === "ArrowRight" ? 1 : -1, i = settledIndex();
    if ((d > 0 && i >= N - 1) || (d < 0 && i <= -1)) return;
    e.preventDefault();
    go(d);
  });
  works.forEach((w, i) => w.cover.addEventListener("focus", () => { if (shown !== i) scrollTo({ top: stepTop(i), behavior: "auto" }); }));
})();
