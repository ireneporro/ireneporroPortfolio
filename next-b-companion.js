/* Companion card (agent B): scroll-companion-card + holo-foil-card.
   One card, front = Irene's portrait, back = her Siamese co-worker. On wide screens it keeps you company only
   at the start of the story, then settles for good:
     hero → beside "One person, from sketch to production." → beside the Selected work heading → spins away
     small while the work and the process play → comes back spinning and growing into the About console.
   Both faces are Irene's: the portrait, and a designed card back (holo lattice + IP cat mark), so a spin reads
   as one card turning on its own axis.
   About is the final landing: from there the card is a real copy in the About layout and scrolls away with it;
   nothing flies below it. Contact has its own static copy in dock-2 (no flight to it).
   The base slots (start, dock-1, dock-2) hold a real copy in the layout, used on phones and with reduced
   motion (no flight: the card simply sits there). The in-between stops ([data-companion-slot].nb-stop) are
   empty boxes this script sizes into measured free space; a stop with no room at the current viewport is
   skipped. The flying copy:
     - the scroll input goes through a critically damped spring (smooth, slightly behind, no wobble);
     - each leg is a curve from the stop it leaves to the stop it lands in, eased in and out and glued to both
       slots at its ends, so take-off and landing never jump;
     - each leg is one slow, eased turn on the Y axis (two on the long one), the card a little smaller in the air;
     - yaw, bank and tilt follow the card's own velocity, and a soft float keeps it alive when the scroll stops.
     - a long leg with no stop to land in steps off screen (to the side it leaves from) and comes back in from
       the side of its next stop, never parked half-visible at an edge. */
(() => {
  const html = document.documentElement;
  const tpl = document.getElementById("nb-card-tpl");
  if (!tpl) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const wide = matchMedia("(min-width: 900px)");

  /* ---------- Glitter tile for the foil, drawn once ---------- */
  (() => {
    const s = 240, c = document.createElement("canvas"); c.width = c.height = s;
    const ctx = c.getContext("2d");
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 260; i++) {
      const x = rnd() * s, y = rnd() * s, l = 55 + rnd() * 35, a = 0.25 + rnd() * 0.75;
      ctx.fillStyle = `hsla(${Math.floor(rnd() * 360)}, 90%, ${l}%, ${a})`;
      ctx.fillRect(x, y, rnd() < 0.8 ? 1 : 2, rnd() < 0.8 ? 1 : 2);
    }
    for (let i = 0; i < 16; i++) {
      const x = rnd() * s, y = rnd() * s, r = 2.5 + rnd() * 4.5;
      ctx.fillStyle = `hsla(${Math.floor(rnd() * 360)}, 100%, 85%, .95)`;
      ctx.beginPath(); ctx.moveTo(x, y - r);
      ctx.quadraticCurveTo(x, y, x + r, y); ctx.quadraticCurveTo(x, y, x, y + r);
      ctx.quadraticCurveTo(x, y, x - r, y); ctx.quadraticCurveTo(x, y, x, y - r); ctx.fill();
    }
    html.style.setProperty("--glitter", `url(${c.toDataURL()})`);
  })();

  const makeCard = () => tpl.content.firstElementChild.cloneNode(true);
  const q = (s, root = document) => root.querySelector(s);

  /* ---------- Free-space fitters: a box in viewport px, or null when there is no room ---------- */
  const MIN_W = 100;
  const lineRects = (el) => {
    if (!el) return [];
    const rg = document.createRange(); rg.selectNodeContents(el);
    return [...rg.getClientRects()].filter((r) => r.width > 1 && r.height > 1);
  };
  const maxRight = (els, top = -Infinity, bottom = Infinity) =>
    Math.max(-Infinity, ...els.flatMap(lineRects).filter((r) => r.bottom > top && r.top < bottom).map((r) => r.right));
  // The largest 5:7 card (≤ max wide) inside [x0,x1]×[top,bottom], aligned as asked.
  function box(x0, x1, top, bottom, max, ax = "center", ay = "center", min = MIN_W) {
    const w = Math.floor(Math.min(max, x1 - x0, (bottom - top) / 1.4));
    if (!(w >= min)) return null;
    const h = w * 1.4;
    const x = ax === "start" ? x0 : ax === "end" ? x1 - w : x0 + (x1 - x0 - w) / 2;
    const y = ay === "start" ? top : ay === "end" ? bottom - h : top + (bottom - top - h) / 2;
    return { x, y, w };
  }
  const R = (el) => el.getBoundingClientRect();
  const FIT = {
    // Between the What I do heading and the sphere (at its widest, the cube state, the sphere is ~0.43 of
    // its square canvas). Only when there is real room: below ~130 px the card would crowd both.
    what() {
      const title = q(".ms__title"), lead = q(".ms__lead"), list = q(".ms__list"), vis = q(".ms__visual");
      if (!title || !list || !vis) return null;
      const v = R(vis), rad = 0.43 * Math.min(v.width, v.height);
      return box(maxRight([title, lead]) + 32, v.left + v.width / 2 - rad - 24, R(title).top + 4, R(list).top - 18, 170, "center", "center", 130);
    },
    // Above the Selected work paragraph, right of the heading.
    workhead() {
      const head = q(".a-work-head"), p = q(".a-work-head > p"), h2 = q(".a-work-head h2");
      if (!head || !p || !h2) return null;
      const hr = R(head), pr = R(p);
      if (pr.left - hr.left < hr.width * 0.4) return null;
      const top = hr.top + 48, bottom = pr.top - 30;
      return box(Math.max(pr.left, maxRight([h2], top, bottom) + 40), hr.right, top, bottom, 170, "start", "end");
    },
  };

  /* ---------- The stops, in story order ----------
     face: 0 = portrait, 180 = cat (turns accumulate, so it always turns the same way going down).
     Sticky stops (inside a pinned stage): in/out = vh after the pin starts / before it ends.
     Flowing stops: in/out = vh before / after the slot is centred in the viewport. */
  const STOPS = [
    { name: "start", face: 0, out: 0.08 },
    { name: "what", face: 360, in: 0.0, out: 0.45 },          // one slow turn per leg …
    { name: "workhead", face: 720, in: 0.04, out: 0.12 },
    { name: "dock-1", face: 1440, in: 0, out: Infinity },     // … two on the long way to About (the final landing)
  ].map((s) => ({ ...s, el: q(`[data-companion-slot="${s.name}"]`) })).filter((s) => s.el);
  // Contact: a static copy, never flown to.
  const dock2 = q('[data-companion-slot="dock-2"]');
  const BASE = new Set(["start", "dock-1"]);
  if (!STOPS.some((s) => BASE.has(s.name))) return;

  function addCopy(s) {
    if (s.copy) return;
    s.copy = s.el.querySelector(":scope > .nb-card") || makeCard();
    if (!s.copy.parentNode) s.el.append(s.copy);
    s.el.classList.add("has-card");
    holo(s.copy);
  }
  STOPS.forEach((s) => { if (BASE.has(s.name)) addCopy(s); });
  if (dock2) { dock2.classList.add("is-static"); addCopy({ el: dock2 }); }

  /* ---------- Holo foil: pointer tilt on a docked copy ---------- */
  function holo(card) {
    const set = (s) => {
      card.style.setProperty("--rx", s.rx.toFixed(2));
      card.style.setProperty("--ry", s.ry.toFixed(2));
      card.style.setProperty("--px", `${s.px.toFixed(2)}%`);
      card.style.setProperty("--py", `${s.py.toFixed(2)}%`);
      card.style.setProperty("--o", s.o.toFixed(3));
    };
    if (reduce) { set({ rx: 0, ry: 0, px: 32, py: 26, o: 0.5 }); return; }
    const MAX = 13, keys = ["rx", "ry", "px", "py", "o"];
    const s = { rx: 0, ry: 0, px: 50, py: 50, o: 0 }, v = { rx: 0, ry: 0, px: 0, py: 0, o: 0 }, t = { ...s };
    let raf = 0, last = 0, active = false;
    const frame = (now) => {
      const dt = Math.min((now - (last || now)) / 1000, 1 / 30); last = now;
      const k = active ? 260 : 120, c = active ? 24 : 9;
      let moving = false;
      for (const key of keys) {
        v[key] += ((t[key] - s[key]) * k - v[key] * c) * dt;
        s[key] += v[key] * dt;
        if (Math.abs(v[key]) > 0.01 || Math.abs(t[key] - s[key]) > 0.01) moving = true;
      }
      set(s);
      raf = moving ? requestAnimationFrame(frame) : 0;
    };
    const wake = () => { if (!raf && !document.hidden) { last = 0; raf = requestAnimationFrame(frame); } };
    const aim = (e) => {
      const r = card.getBoundingClientRect();
      const x = Math.min(Math.max((e.clientX - r.left) / r.width, 0), 1);
      const y = Math.min(Math.max((e.clientY - r.top) / r.height, 0), 1);
      active = true;
      t.ry = (x - 0.5) * 2 * MAX; t.rx = (0.5 - y) * 2 * MAX;
      t.px = x * 100; t.py = y * 100; t.o = 1;
      wake();
    };
    const release = () => { active = false; t.rx = 0; t.ry = 0; t.px = 50; t.py = 50; t.o = 0; wake(); };
    card.addEventListener("pointermove", aim);
    card.addEventListener("pointerdown", aim);
    card.addEventListener("pointerleave", release);
    card.addEventListener("pointerup", (e) => { if (e.pointerType !== "mouse") release(); });
    card.addEventListener("pointercancel", release);
  }

  /* ---------- Flight ---------- */
  const PI = Math.PI, PERSPECTIVE = 1100;
  const clamp01 = (t) => Math.min(1, Math.max(0, t));
  const clampA = (v, a) => Math.max(-a, Math.min(a, v));
  const smoother = (t) => t * t * t * (t * (t * 6 - 15) + 10);          // ease-in-out, still at both ends
  const sineIO = (t) => 0.5 - 0.5 * Math.cos(PI * clamp01(t));
  const bell = (t) => { const s = Math.sin(PI * clamp01(t)); return s * s; }; // 0 → 1 → 0, flat at both ends
  // Identity in the middle, eases into a bound outside it (keeps a far-away slot from dragging the card off screen).
  const soft = (v, lo, hi, m) => {
    const a = lo + m, b = hi - m;
    if (v < a) return a - m * (1 - Math.exp((v - a) / m));
    if (v > b) return b + m * (1 - Math.exp((b - v) / m));
    return v;
  };
  const stickyOf = (el) => {
    for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) if (getComputedStyle(n).position === "sticky") return n;
    return null;
  };

  let flyer = null, raf = 0, on = false, act = [], bw = 300, bh = 420;
  let Y = scrollY, Yv = 0, lastSy = scrollY, vel = 0, last = 0, T = 0;
  let lastPx = null, vx = 0, yaw = 0, bank = 0, tilt = 0, docked = null, flyOn = false, prevX = 0, prevY = 0, prevW = 0;

  function setDocked(s) {
    if (docked === s) return;
    docked = s;
    STOPS.forEach((t) => t.el.classList.toggle("is-docked", t === s));
  }
  function setFly(v) { if (v !== flyOn) { flyOn = v; flyer.classList.toggle("is-on", v); } }

  function measure() {
    if (!on) return;
    const vh = innerHeight, sy = scrollY, maxY = document.documentElement.scrollHeight - vh;
    // 1. Size the in-between stops into the free space they belong to.
    STOPS.forEach((s) => {
      if (!FIT[s.name]) return;
      s.el.classList.remove("is-off");
      const b = FIT[s.name]();
      const op = s.el.offsetParent;
      if (!b || !op) { s.el.classList.add("is-off"); s.ok = false; return; }
      const o = R(op);
      s.el.style.left = `${Math.round(b.x - o.left - op.clientLeft)}px`;
      s.el.style.top = `${Math.round(b.y - o.top - op.clientTop)}px`;
      s.el.style.width = `${b.w}px`;
      s.ok = true; s.roam = b.roam || 0;
    });
    // 2. Scroll ranges: when the card arrives at each stop and when it leaves.
    const list = [];
    STOPS.forEach((s) => {
      if (FIT[s.name] && !s.ok) return;
      const r = R(s.el);
      if (r.width < 1) return;
      const st = stickyOf(s.el);
      s.sticky = !!st;
      if (st) {
        const par = st.parentElement, pt = R(par).top + sy, top0 = parseFloat(getComputedStyle(st).top) || 0;
        const pinStart = pt - top0, pinEnd = pt + par.offsetHeight - st.offsetHeight - top0;
        if (s.in === "hold") {
          const hold = parseFloat(st.closest("[data-hs]")?.dataset.hold) || 0;
          s.arrive = pinEnd - hold; s.leave = s.arrive + s.out * vh;
        } else { s.arrive = pinStart + s.in * vh; s.leave = pinEnd - s.out * vh; }
      } else {
        const dockY = s.name === "start" ? 0 : Math.min(maxY, Math.max(0, r.top + sy + r.height / 2 - vh / 2));
        s.arrive = s.name === "start" ? -Infinity : dockY - (typeof s.in === "number" ? s.in : 0) * vh;
        s.leave = dockY + s.out * vh;
        s.dockY = dockY;
        addCopy(s);
        s.copy.style.setProperty("--face", `${s.face % 360}deg`);
      }
      if (s.leave < s.arrive) s.leave = s.arrive;
      // Keep every leg long enough to read; a stop that would crowd its neighbour is skipped.
      const prev = list[list.length - 1];
      if (prev && s.arrive < prev.leave + vh * 0.32) {
        if (!BASE.has(s.name)) return;
        if (!BASE.has(prev.name)) list.pop();
      }
      list.push(s);
    });
    act = list;
    // A leg that skips a stop (no room for it at this size), or is very long, would float over sections with
    // nowhere to land: the card steps off screen on the side of the stop it leaves and comes back in from the
    // side of the stop it lands in. A turn on such a leg plays half on the way out and half on the way back.
    const side = (s) => (R(s.el).left + R(s.el).width / 2 > innerWidth / 2 ? 1 : -1);
    act.forEach((s, k) => {
      s.autoVia = 0;
      if (!k || s.via) return;
      const p = act[k - 1];
      const skipped = STOPS.indexOf(s) - STOPS.indexOf(p) > 1;
      if (skipped || s.arrive - p.leave > vh * 3.2) s.autoVia = { out: side(p), in: side(s) };
    });
    STOPS.forEach((s) => { if (!act.includes(s) && FIT[s.name]) s.el.classList.add("is-off"); });
    // 3. The flying copy matches the largest stop, so it never scales up past its own pixels.
    bw = Math.max(...act.map((s) => R(s.el).width)); bh = bw * 1.4;
    flyer.style.width = `${bw}px`; flyer.style.height = `${bh}px`;
    // Docked copies on whole pixels (layouts are full of fractions), like the flying copy.
    act.forEach((s) => {
      if (!s.copy || s.sticky) return;
      const c = s.copy; c.style.left = c.style.top = "0px";
      const r = c.getBoundingClientRect(), x = r.left + scrollX, y = r.top + scrollY;
      c.style.left = `${(Math.round(x) - x).toFixed(4)}px`; c.style.top = `${(Math.round(y) - y).toFixed(4)}px`;
    });
    docked = undefined;
    wake();
  }

  const poseOf = (s) => { const r = R(s.el); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width }; };

  function frame(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; T += dt;
    const sy = scrollY, vh = innerHeight, vw = innerWidth;

    // Scroll spring: critically damped, so it trails a little and settles without overshoot.
    const w0 = 6.5;
    Yv += (w0 * w0 * (sy - Y) - 2 * w0 * Yv) * dt; Y += Yv * dt;
    if (Math.abs(sy - Y) < 0.25 && Math.abs(Yv) < 2) { Y = sy; Yv = 0; }
    if (Math.abs(sy - Y) > vh * 3) { Y = sy; Yv = 0; }      // a nav jump: catch up instead of crossing the page
    vel += ((sy - lastSy) / dt - vel) * Math.min(1, dt * 6); lastSy = sy;

    let i = 0;
    while (i < act.length - 1 && Y >= act[i].leave) i++;
    const S = act[i];
    let alive = false, pose = null, rot = null, lift = 0;
    // Home for good (About): the portrait takes its colour (next-b.css), it travels in black and white.
    flyer.classList.toggle("is-home", S.name === "dock-1" && Y >= S.arrive - vh * 0.2);

    if (i === 0 || Y >= S.arrive) {
      if (!S.sticky) {                                       // sitting in the layout: the real copy shows
        setDocked(S); setFly(false); lastPx = null;
      } else {                                               // waiting in a pinned stage: it breathes
        setDocked(null); setFly(true);
        const p = poseOf(S), v = (Y - S.arrive) / Math.max(1, S.leave - S.arrive), W = bell(v);
        const span = S.leave - S.arrive, cycles = Math.max(1, Math.round(span / (vh * 2.6)));
        const roam = (S.roam || 0) * Math.sin(2 * PI * cycles * clamp01(v));
        pose = { x: p.x, y: p.y + (roam - 12) * W + 5 * Math.sin(T * 2 * PI / 5.6) * W, w: p.w };
        rot = { rx: clampA(vel * 0.004, 4) * W * 0.6, ry: S.face + 7 * Math.sin(2 * PI * clamp01(v)) * W + 2.2 * Math.sin(T * 2 * PI / 8.3) * W, rz: 1 * Math.sin(T * 2 * PI / 6.7 + 1) * W };
        lift = 0.35 * W;
        alive = W > 0.002;
      }
    } else {
      setDocked(null); setFly(true);
      const A = act[i - 1], B = S;
      const pa = poseOf(A), pb = poseOf(B);
      const ky = (p) => ({ x: soft(p.x, -p.w * 0.6, vw + p.w * 0.6, p.w * 0.5), y: soft(p.y, -p.w * 0.7, vh + p.w * 0.7, vh * 0.18) });
      // Glued to the real slot at both ends (also when a fast fling has already scrolled it away).
      const glue = (p, g) => { const k = ky(p); return { x: k.x + (p.x - k.x) * g, y: k.y + (p.y - k.y) * g }; };
      const L = Math.max(1, B.arrive - A.leave);
      let f, turn, x, y, w;
      if (B.via || B.autoVia) {
        // Step aside: leave with the stop it was in, wait off screen while the section plays, come back in
        // with the next stop. Never parked half-visible at an edge.
        const offAt = (sd, w, yf) => ({ x: sd > 0 ? vw + w * 1.1 : -w * 1.1, y: vh * yf });
        const offOut = B.via ? B.via(vw, vh, pb.w) : offAt(B.autoVia.out, pa.w, 0.38);
        const offIn = B.via ? offOut : offAt(B.autoVia.in, pb.w, 0.5);
        const Lx = Math.min(L * 0.4, vh * 1.15), Le = Math.min(L * 0.45, vh * 1.25);
        const u1 = clamp01((Y - A.leave) / Lx), u2 = clamp01((Y - (B.arrive - Le)) / Le);
        let from, to, e, ww;
        // It shrinks and spins as it leaves, and spins and grows back as it arrives.
        if (u2 > 0) { e = smoother(u2); from = offIn; to = glue(pb, sineIO((u2 - 0.5) / 0.5)); f = bell(u2); turn = 0.5 + 0.5 * sineIO(u2); ww = pb.w * (0.5 + 0.5 * sineIO(u2)); }
        else { e = smoother(u1); from = glue(pa, 1 - sineIO(u1 / 0.5)); to = offOut; f = u1 < 1 ? bell(u1) : 0; turn = 0.5 * sineIO(u1); ww = pa.w * (1 - 0.5 * sineIO(u1)); }
        // A soft arc: up and over on the way out, down and in on the way back.
        const c = { x: (from.x + to.x) / 2, y: Math.min(from.y, to.y) - vh * 0.06 };
        const m0 = (1 - e) * (1 - e), m1 = 2 * (1 - e) * e, m2 = e * e;
        x = m0 * from.x + m1 * c.x + m2 * to.x; y = m0 * from.y + m1 * c.y + m2 * to.y; w = ww;
        if (u1 >= 1 && u2 <= 0) { setFly(false); lastPx = null; pose = null; }
      } else {
        const u = clamp01((Y - A.leave) / L), e = smoother(u);
        f = bell(u);
        const a = glue(pa, 1 - sineIO(u / 0.25)), b = glue(pb, sineIO((u - 0.75) / 0.25));
        const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
        const bow = Math.min(len * 0.16, vw * 0.12) * (B.bow || (i % 2 ? 1 : -1));
        const V = { x: (a.x + b.x) / 2 - (dy / len) * bow, y: (a.y + b.y) / 2 + (dx / len) * bow };
        const m0 = (1 - e) * (1 - e), m1 = 2 * (1 - e) * e, m2 = e * e;
        x = m0 * a.x + m1 * V.x + m2 * b.x; y = m0 * a.y + m1 * V.y + m2 * b.y;
        w = (pa.w + (pb.w - pa.w) * e) * (1 - 0.3 * f);        // smaller in the air, full size on landing
        turn = sineIO((u - 0.08) / 0.84);                       // one full, slow turn on its own axis
      }
      if (flyOn) pose = { x, y: y + 7 * Math.sin(T * 2 * PI / 5.2) * f, w };
      // The card's own velocity steers it: yaw and bank into the curve, tilt with the scroll.
      if (pose) { if (lastPx !== null) vx += (((pose.x - lastPx) / dt) - vx) * Math.min(1, dt * 5); lastPx = pose.x; } else vx = 0;
      const k = Math.min(1, dt * 4);
      yaw += (clampA(-vx * 0.012, 10) - yaw) * k;
      bank += (clampA(vx * 0.004, 4) - bank) * k;
      tilt += (clampA(vel * 0.004, 5) - tilt) * k;
      rot = {
        rx: tilt * f,
        ry: A.face + (B.face - A.face) * turn + yaw * f + 3 * Math.sin(T * 2 * PI / 7.9) * f,
        rz: bank * f + 1.2 * Math.sin(T * 2 * PI / 6.3 + 1) * f,
      };
      lift = f;
      alive = !!pose && (f > 0.002 || Math.abs(vx) > 1);
    }

    if (pose) {
      // Keep running while the slot itself still moves (the panel strip and the stages glide to rest).
      if (Math.abs(pose.x - prevX) + Math.abs(pose.y - prevY) + Math.abs(pose.w - prevW) > 0.05) alive = true;
      prevX = pose.x; prevY = pose.y; prevW = pose.w;
      const s = pose.w / bw, dpr = devicePixelRatio || 1;
      const px = (v) => (Math.round(v * dpr) / dpr).toFixed(2);
      flyer.style.transform = `translate3d(${px(pose.x - bw / 2)}px, ${px(pose.y - bh / 2)}px, 0) perspective(${PERSPECTIVE}px) rotateX(${rot.rx.toFixed(2)}deg) rotateY(${rot.ry.toFixed(2)}deg) rotateZ(${rot.rz.toFixed(2)}deg) scale(${s.toFixed(4)})`;
      flyer.style.setProperty("--lift", lift.toFixed(3));
      flyer.style.setProperty("--gx", (50 + Math.sin(rot.ry * PI / 180) * 24 + rot.rz * 2).toFixed(1));
    }
    // The dashed frames in About and Contact brighten as the card gets close.
    act.forEach((s) => {
      if (!s.el.classList.contains("nb-dock")) return;
      const near = (1 - clamp01(Math.abs(Y - s.arrive) / (vh * 0.8))).toFixed(3);
      if (s.el.style.getPropertyValue("--near") !== near) s.el.style.setProperty("--near", near);
    });

    if ((Y !== sy || alive) && !document.hidden) raf = requestAnimationFrame(frame);
  }
  function wake() { if (!on || raf || document.hidden) return; last = performance.now(); raf = requestAnimationFrame(frame); }

  function enable() {
    if (!flyer) {
      flyer = makeCard();
      flyer.classList.add("nb-card--fly");
      document.body.append(flyer);
    }
    on = true;
    html.classList.add("nb-fly");
    Y = lastSy = scrollY; Yv = 0; docked = undefined; flyOn = flyer.classList.contains("is-on");
    measure();
    if (act.length < 2) disable();
  }
  function disable() {
    on = false;
    cancelAnimationFrame(raf); raf = 0;
    html.classList.remove("nb-fly");
    flyer?.classList.remove("is-on"); flyOn = false;
    STOPS.forEach((s) => { s.el.classList.remove("is-docked"); s.el.style.removeProperty("--near"); if (s.copy) s.copy.style.left = s.copy.style.top = ""; });
  }
  const sync = () => { if (wide.matches && !reduce) { if (!on) enable(); else measure(); } else if (on) disable(); };

  if (/[?&]nbdebug\b/.test(location.search)) window.__nbc = () => ({ Y, act: act.map((s) => ({ n: s.name, a: Math.round(s.arrive), l: Math.round(s.leave), sticky: s.sticky, w: Math.round(R(s.el).width) })), docked: docked?.name, fly: flyOn, t: flyer?.style.transform });
  addEventListener("scroll", wake, { passive: true });
  let rt = 0;
  const later = () => { clearTimeout(rt); rt = setTimeout(sync, 120); };
  addEventListener("resize", later);
  wide.addEventListener?.("change", sync);
  // Pinned sections above change height while they load: re-measure (debounced, after their own measure).
  new ResizeObserver(() => { if (on) later(); }).observe(document.body);
  document.addEventListener("visibilitychange", wake);
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(sync);
  addEventListener("load", later);
  sync();
})();
