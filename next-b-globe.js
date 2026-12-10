/* Where I work from (agent B): globe cards.
   A dotted Earth drawn in canvas 2D (no WebGL), pins per place, arcs from home to the teams, and DOM photo
   cards pinned to the places. A slow tour flies from place to place; only the cards of the place in focus
   (and the one before it) show, so the photos rotate instead of piling up. Drag to spin, click a card or a
   pin to fly there. Per frame the cards only get transform + opacity. The loop runs only while on screen. */
(() => {
  const wrap = document.querySelector("[data-globe]");
  if (!wrap) return;
  const section = wrap.closest(".nb-where");
  const canvas = wrap.querySelector(".nb-globe__canvas");
  const ctx = canvas.getContext("2d");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const readout = section.querySelector(".nb-where__readout");
  const legend = [...section.querySelectorAll("[data-globe-go]")];
  wrap.classList.add("is-js");

  /* ---------- Places ---------- */
  const CITIES = [
    { id: "spain", name: "Spain", lat: 38.35, lon: -0.48, tz: "Europe/Madrid", kind: "home" },
    { id: "valencia", name: "Valencia", lat: 39.47, lon: -0.38, tz: "Europe/Madrid", kind: "road" },
    { id: "madrid", name: "Madrid", lat: 40.42, lon: -3.70, tz: "Europe/Madrid", kind: "road" },
    { id: "barcelona", name: "Barcelona", lat: 41.39, lon: 2.17, tz: "Europe/Madrid", kind: "road" },
    { id: "lyon", name: "Lyon", lat: 45.76, lon: 4.84, tz: "Europe/Paris", kind: "road" },
    { id: "brussels", name: "Brussels", lat: 50.85, lon: 4.35, tz: "Europe/Brussels", kind: "road" },
    { id: "milan", name: "Milan", lat: 45.46, lon: 9.19, tz: "Europe/Rome", kind: "road" },
    { id: "como", name: "Lake Como", lat: 45.99, lon: 9.26, tz: "Europe/Rome", kind: "road" },
    { id: "turin", name: "Turin", lat: 45.07, lon: 7.69, tz: "Europe/Rome", kind: "road" },
    { id: "rome", name: "Rome", lat: 41.89, lon: 12.49, tz: "Europe/Rome", kind: "road" },
    { id: "krakow", name: "Kraków", lat: 50.06, lon: 19.94, tz: "Europe/Warsaw", kind: "road" },
    { id: "boston", name: "Boston", lat: 42.36, lon: -71.06, tz: "America/New_York", kind: "team" },
    { id: "miami", name: "Miami", lat: 25.79, lon: -80.13, tz: "America/New_York", kind: "team" },
    { id: "los-angeles", name: "Los Angeles", lat: 34.02, lon: -118.49, tz: "America/Los_Angeles", kind: "team" },
    { id: "santiago", name: "Santiago", lat: -33.45, lon: -70.67, tz: "America/Santiago", kind: "team" },
  ];
  const ARCS = [["spain", "boston", "team"], ["spain", "miami", "team"], ["spain", "los-angeles", "team"], ["spain", "santiago", "team"],
    ["spain", "milan", "road"], ["spain", "krakow", "road"], ["spain", "rome", "road"], ["spain", "brussels", "road"], ["spain", "lyon", "road"]];
  // The tour: Europe first (home, then the road), then across to the teams, and back home.
  const TOUR = ["spain", "valencia", "madrid", "barcelona", "lyon", "turin", "milan", "como", "rome", "krakow", "brussels", "spain", "boston", "miami", "los-angeles", "santiago"];
  const TOUR_MS = 4200;
  const BASE_TILT = 0.36;
  const DOT_SPACING = 1.9;

  // Land mask: equirectangular, 2° per cell, row 0 = 90°N, column 0 = 180°W. '#' land.
  const MASK = `
....................................................................................................................................................................................
....................................................................................................................................................................................
....................................................................................................................................................................................
...............................................############........###########......................................................................................................
..........................................#########################################................####.................................###.........................................
......................................##.########################################..............########..................................#####......................................
.............................####.##....#.##..#####...##########################.................##..#....................##................######..................................
............................#...#####..##.########...........###################......................................####...........##############............###..#...............
...........................##########..#####.#######..........#################.....................................###......#....########################......###.................
#........######.............#..########.####.##########.......#################.......................###...........##.....###.###########################################..........
#......################################.######.##..#####.......###############....................###########.......#.##############################################################
####...##########################################....######....##########........................##############.####################################################################
.###..###########################################..#######......######........#####............######.##############################################################################
.......######################################..###.#..####......#####...........#............#######.###############################################################################
.......####################################........####..........####.......................#######..####################################################################.#######...
.........####.#.....#######################........#####.##..................................######...#################################################################...##........
..........##.#.........#######################.....########............................##.....#.##...###########################################################........####........
........##..............#########################.###########.........................####....###.############################################################..........###.........
.......................#.########################.############.......................##.###.######################################################################......##..........
..........................####################################.........................###########################################################################..................
...........................###############################...##.........................########################################################################.#..................
............................###############################..###.........................#######################################################################.#..................
............................################################.............................################..#.#####.############################################..#..................
............................###########################..............................########..##.######......####..#########################################...##..................
............................###########################..............................######...#.###################..######################################.....#...................
............................#########################................................#####........#.##.############..################################...##......#...................
.............................#######################..................................###..####..#...#..###############################################..##...###...................
.............................#######################...................................########...........#.##########################################...##.####....................
...............................####################..................................############...#......############################################....##.......................
................................##################...................................##############.###################################################.............................
................................###########.....##..................................##############################.####################################.............................
.................................#.#######.......#.................................########################.#######.##################################..............................
..................................#.#####.........................................##################################.#.################################.............................
.....................................####.......###...............................##########################.###########....########################..#.............................
.....................................#####...##...###............................############################.##########.....#########..##########..................................
............#........................#####.###.......##...........................###########################.#########.......#######....######.#...................................
.......................................#######....................................############################.######.........#####......#######......#.............................
...........................................#####.................................###################################...........###.........######.....#.............................
.............................................####................................################################..............###.........######......#............................
...............................................#....#####.........................##################################............##.........#.####......##...........................
................................................############.......................################################.............#.#........#..#........##...........................
...................................................##########.......................###############################...............#.........#...........#...........................
...................................................#############.....................#####..######################........................#.##.....##...............................
...................................................##############..............................###################........................####....###...............................
..................................................###############.............................##################...........................###..#####.#..#..........................
.................................................##################...........................#################.............................##...######.....#.......................
..................................................####################.........................###############...............................##..###.##...#.######..................
.................................................#######################........................##############................................#.......#.......#####..#..............
..................................................#######################.......................##############.................................####............#####................
..................................................#######################.......................##############....................................#.....#.......##.##...............
...................................................#####################.........................#############......................................................................
...................................................####################.........................###############...#........................................###...#..................
....................................................###################.........................##############...##.....................................######...##.................
......................................................#################.........................##############..###....................................############.................
.......................................................###############..........................############....###...................................##############................
.......................................................###############...........................###########....##..................................#################.......#.......
.......................................................##############............................###########....##.................................###################..............
......................................................############...............................##########.....##.................................###################..............
......................................................############...............................##########........................................####################.............
......................................................############................................########.........................................####################.............
......................................................###########..................................######...........................................###################.............
......................................................##########...................................#####............................................#####....#########..............
......................................................#########.....................................................................................#..........#######..............
.....................................................#########..................................................................................................#####............#..
.....................................................########....................................................................................................#.#.............##.
.....................................................######.......................................................................................................##............##..
.....................................................#####.........................................................................................................#...........##...
....................................................#####....................................................................................................................###....
....................................................#####.....................................................................................................................#.....
....................................................#####...........................................................................................................................
....................................................####....#.......................................................................................................................
.....................................................###............................................................................................................................
......................................................###...........................................................................................................................
....................................................................................................................................................................................
`.trim().split("\n");
  // 2° per row: 90 rows from pole to pole. The southern rows are all water, so the mask stops early; pad it.
  while (MASK.length < 90) MASK.push(".".repeat(MASK[0].length));
  const MW = MASK[0].length, MH = MASK.length;
  const isLand = (lat, lon) => {
    const c = Math.floor(((lon + 180) / 360) * MW) % MW;
    const r = Math.min(MH - 1, Math.floor(((90 - lat) / 180) * MH));
    return MASK[r] ? MASK[r].charCodeAt(c) === 35 : false;
  };

  /* ---------- Geometry ---------- */
  const DEG = Math.PI / 180, TAU = Math.PI * 2;
  const vec = (lat, lon) => [Math.cos(lat * DEG) * Math.sin(lon * DEG), Math.sin(lat * DEG), Math.cos(lat * DEG) * Math.cos(lon * DEG)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const wrapPi = (a) => a - TAU * Math.round(a / TAU);

  const dotList = [];
  for (let lat = 90 - DOT_SPACING / 2; lat > -90; lat -= DOT_SPACING) {
    const n = Math.max(1, Math.round((360 * Math.cos(lat * DEG)) / DOT_SPACING));
    for (let i = 0; i < n; i++) {
      const lon = -180 + ((i + 0.5) * 360) / n;
      if (isLand(lat, lon)) dotList.push(...vec(lat, lon));
    }
  }
  const DOTS = new Float32Array(dotList);
  const ND = DOTS.length / 3;
  const NB = 7;
  const bucketXY = Array.from({ length: NB }, () => new Float32Array(ND * 2));
  const bucketN = new Uint32Array(NB);
  const GRID = [];
  for (let lon = -180; lon < 180; lon += 30) { const l = []; for (let lat = -90; lat <= 90; lat += 5) l.push(vec(lat, lon)); GRID.push(l); }
  for (let lat = -60; lat <= 60; lat += 30) { const l = []; for (let lon = -180; lon <= 180; lon += 5) l.push(vec(lat, lon)); GRID.push(l); }

  const cityById = {};
  CITIES.forEach((c, i) => { c.v = vec(c.lat, c.lon); c.i = i; c.phase = i * 0.37; c.p = [0, 0, 0]; cityById[c.id] = c; });
  const arcs = ARCS.map(([from, to, kind], k) => {
    const a = cityById[from].v, b = cityById[to].v;
    const w = Math.acos(clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1));
    return { a, b, w, sinW: Math.sin(w), lift: 0.05 + (0.32 * w) / Math.PI, offset: k * 1.3, kind };
  });

  /* ---------- State ---------- */
  let W = 0, H = 0, dpr = 1, cx = 0, cy = 0, R = 100;
  let yaw = 0.48 * DEG, tilt = BASE_TILT, vel = 0, time = 0;
  let tween = null, hovered = 0, dragging = null, focusId = null, prevId = null;
  const theme = {};
  let cY = 1, sY = 0, cT = 1, sT = 0;
  const setRotation = () => { cY = Math.cos(yaw); sY = Math.sin(yaw); cT = Math.cos(tilt); sT = Math.sin(tilt); };
  function rotate(x, y, z, out) {
    const x1 = x * cY + z * sY, z1 = z * cY - x * sY;
    out[0] = x1; out[1] = y * cT - z1 * sT; out[2] = y * sT + z1 * cT;
    return out;
  }
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  function readTheme() {
    const cs = getComputedStyle(section);
    const rgb = (name, fallback) => {
      let h = (cs.getPropertyValue(name).trim() || fallback).replace("#", "");
      if (h.length === 3) h = h.split("").map((c) => c + c).join("");
      const n = parseInt(h.slice(0, 6), 16);
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    };
    theme.land = rgb("--land", "#c7c4be");
    theme.ocean = rgb("--ocean", "#121213");
    theme.accent = rgb("--accent", "#909091");
    theme.acid = rgb("--accent-2", "#f0ede7");
    theme.lilac = [220, 217, 211];
    // The legend's colours: home = pink (--accent-2), teams = acid (--accent-3), worked from = white.
    theme.team = rgb("--accent-3", "#dfff5d");
    theme.ink = rgb("--ink", "#f4f1ea");
    const sprite = (c) => {
      const g = document.createElement("canvas"); g.width = g.height = 64;
      const gc = g.getContext("2d"), grad = gc.createRadialGradient(32, 32, 0, 32, 32, 32);
      grad.addColorStop(0, rgba(c, 0.9)); grad.addColorStop(0.25, rgba(c, 0.35)); grad.addColorStop(1, rgba(c, 0));
      gc.fillStyle = grad; gc.fillRect(0, 0, 64, 64);
      return g;
    };
    theme.glowAcid = sprite(theme.acid);
    theme.glowLilac = sprite(theme.lilac);
    theme.glowTeam = sprite(theme.team);
  }
  const pinColor = (c) => (c.kind === "home" ? theme.acid : c.kind === "team" ? theme.team : [255, 255, 255]);

  /* ---------- Cards ---------- */
  const SIDES = { tr: [0.55, -1], tl: [-0.55, -1], br: [0.55, 1], bl: [-0.55, 1] };
  const cards = [...wrap.querySelectorAll(".nb-gc")].map((el, i) => ({
    el, city: cityById[el.dataset.city], side: SIDES[el.dataset.side] || SIDES.tr, sideKey: el.dataset.side || "tr",
    w: 0, h: 0, ax: 0, ay: 0, x: 0, y: 0, s: 1, op: 0, show: 0, sx: 0, sy: 0, shown: true, lastT: "", lastO: "", phase: i * 1.7, on: true,
  }));
  function measureCards() {
    cards.forEach((c) => {
      c.on = getComputedStyle(c.el).display !== "none";
      c.w = c.el.offsetWidth; c.h = c.el.offsetHeight;
      c.ax = c.sideKey[1] === "r" ? 22 : c.w - 22;
      c.ay = c.sideKey[0] === "t" ? c.h : 0;
    });
  }
  // Which cards are wanted right now: the place in focus, and (on wide screens) the one before it.
  const wanted = (c) => c.city.id === focusId || (W >= 720 && c.city.id === prevId);

  function layoutCards(dt) {
    const len = clamp(R * 0.2, 24, 48);
    const live = [];
    for (const c of cards) {
      if (!c.on || !c.w) continue;
      const p = c.city.p;
      const want = wanted(c) ? 1 : 0;
      c.show = reduced ? want : c.show + (want - c.show) * (1 - Math.exp(-dt * 2.8));   // ~1 s in and out
      c.op = c.show * (reduced ? (p[2] > 0.3 ? 1 : 0) : smooth(0.2, 0.46, p[2]));
      c.s = (0.84 + 0.16 * clamp(p[2], 0, 1)) * (0.92 + 0.08 * c.show);
      const px = cx + R * p[0], py = cy - R * p[1];
      const float = reduced ? 0 : Math.sin(time * 0.9 + c.phase) * 3.5;
      c.rx = px + c.side[0] * len - c.ax * c.s;
      c.ry = py + c.side[1] * len - c.ay * c.s + float;
      c.px = px; c.py = py;
      if (c.op > 0.02) live.push(c);
    }
    for (const c of cards) { c.tx = 0; c.ty = 0; }
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
        const a = live[i], b = live[j], gap = 10;
        const ax = a.rx + a.tx, ay = a.ry + a.ty, bx = b.rx + b.tx, by = b.ry + b.ty;
        const ox = Math.min(ax + a.w * a.s, bx + b.w * b.s) - Math.max(ax, bx) + gap;
        const oy = Math.min(ay + a.h * a.s, by + b.h * b.s) - Math.max(ay, by) + gap;
        if (ox <= 0 || oy <= 0) continue;
        if (oy < ox) { const d = (ay < by ? -oy : oy) / 2; a.ty += d; b.ty -= d; }
        else { const d = (ax < bx ? -ox : ox) / 2; a.tx += d; b.tx -= d; }
      }
    }
    const m = 12;
    for (const c of cards) {
      if (!c.on || !c.w) continue;
      const k = reduced ? 1 : 0.16;
      c.sx += (c.tx - c.sx) * k; c.sy += (c.ty - c.sy) * k;
      c.x = clamp(c.rx + c.sx, m, W - m - c.w * c.s);
      c.y = clamp(c.ry + c.sy, m, H - m - c.h * c.s);
      const tr = `translate3d(${c.x.toFixed(1)}px,${c.y.toFixed(1)}px,0) scale(${c.s.toFixed(3)})`;
      const o = c.op.toFixed(3);
      if (tr !== c.lastT) { c.el.style.transform = tr; c.lastT = tr; }
      if (o !== c.lastO) { c.el.style.opacity = o; c.lastO = o; }
      const shown = c.op > 0.02;
      if (shown !== c.shown) { c.el.classList.toggle("is-hidden", !shown); c.shown = shown; }
    }
  }

  /* ---------- Drawing ---------- */
  const tmp = [0, 0, 0];
  function draw(dt = 0) {
    setRotation();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    let g = ctx.createRadialGradient(cx, cy, R * 0.92, cx, cy, R * 1.38);
    g.addColorStop(0, rgba(theme.accent, 0.3)); g.addColorStop(0.35, rgba(theme.accent, 0.08)); g.addColorStop(1, rgba(theme.accent, 0));
    ctx.fillStyle = g; ctx.fillRect(cx - R * 1.4, cy - R * 1.4, R * 2.8, R * 2.8);

    g = ctx.createRadialGradient(cx - R * 0.38, cy - R * 0.42, R * 0.05, cx, cy, R);
    g.addColorStop(0, rgba(theme.ocean.map((v) => Math.min(255, v * 2.2 + 12)), 1));
    g.addColorStop(0.65, rgba(theme.ocean, 1));
    g.addColorStop(1, rgba(theme.ocean.map((v) => v * 0.55), 1));
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fillStyle = g; ctx.fill();

    ctx.lineWidth = 1; ctx.strokeStyle = rgba(theme.accent, 0.08);
    ctx.beginPath();
    for (const line of GRID) {
      let pen = false;
      for (const v of line) {
        rotate(v[0], v[1], v[2], tmp);
        if (tmp[2] < 0) { pen = false; continue; }
        const x = cx + R * tmp[0], y = cy - R * tmp[1];
        if (pen) ctx.lineTo(x, y); else { ctx.moveTo(x, y); pen = true; }
      }
    }
    ctx.stroke();

    bucketN.fill(0);
    const Lx = -0.42, Ly = 0.5, Lz = 0.76;
    for (let i = 0; i < ND; i++) {
      const o = i * 3;
      rotate(DOTS[o], DOTS[o + 1], DOTS[o + 2], tmp);
      const z = tmp[2];
      if (z <= 0.02) continue;
      const lit = Math.max(0, tmp[0] * Lx + tmp[1] * Ly + z * Lz);
      const shade = 0.5 * Math.sqrt(z) + 0.5 * lit;
      const b = Math.min(NB - 1, (shade * NB) | 0);
      const n = bucketN[b]++ * 2, arr = bucketXY[b];
      arr[n] = cx + R * tmp[0]; arr[n + 1] = cy - R * tmp[1];
    }
    const baseR = clamp(R * 0.0068, 0.8, 1.9);
    for (let b = 0; b < NB; b++) {
      const n = bucketN[b]; if (!n) continue;
      const t = (b + 0.5) / NB, r = baseR * (0.62 + 0.38 * t), arr = bucketXY[b];
      ctx.fillStyle = rgba(theme.land, (0.12 + 0.8 * Math.pow(t, 1.15)).toFixed(3));
      ctx.beginPath();
      for (let k = 0; k < n * 2; k += 2) { ctx.moveTo(arr[k] + r, arr[k + 1]); ctx.arc(arr[k], arr[k + 1], r, 0, TAU); }
      ctx.fill();
    }

    g = ctx.createRadialGradient(cx, cy, R * 0.78, cx, cy, R);
    g.addColorStop(0, rgba(theme.accent, 0)); g.addColorStop(1, rgba(theme.accent, 0.22));
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fillStyle = g; ctx.fill();
    const lg = ctx.createLinearGradient(cx - R, cy - R, cx + R * 0.6, cy + R * 0.8);
    lg.addColorStop(0, rgba(theme.accent, 0.85)); lg.addColorStop(0.5, rgba(theme.accent, 0.12)); lg.addColorStop(1, rgba(theme.accent, 0));
    ctx.beginPath(); ctx.arc(cx, cy, R - 0.5, 0, TAU); ctx.lineWidth = 1.4; ctx.strokeStyle = lg; ctx.stroke();

    ctx.lineCap = "round";
    for (const arc of arcs) {
      let head = 1, tail = 0;
      if (!reduced) {
        const t = (time + arc.offset) % 9.6;
        head = easeInOut(clamp(t / 2, 0, 1));
        tail = easeInOut(clamp((t - 1.2) / 2, 0, 1));
        if (tail >= 1) continue;
      }
      drawArc(arc, tail, head);
    }

    for (const c of CITIES) {
      rotate(c.v[0], c.v[1], c.v[2], c.p);
      const a = smooth(-0.02, 0.18, c.p[2]);
      if (a <= 0) continue;
      const x = cx + R * c.p[0], y = cy - R * c.p[1];
      const focus = c.id === focusId, home = c.kind === "home";
      const col = pinColor(c);
      const gs = (focus ? 32 : home ? 28 : 20) * (0.7 + 0.3 * c.p[2]);
      ctx.globalAlpha = a * 0.9;
      ctx.drawImage(home ? theme.glowAcid : theme.glowLilac, x - gs / 2, y - gs / 2, gs, gs);
      if (!reduced) {
        for (let k = 0; k < (focus ? 2 : 1); k++) {
          const p = (time * 0.55 + c.phase + k * 0.5) % 1;
          ctx.globalAlpha = a * (1 - p) * 0.7;
          ctx.beginPath(); ctx.arc(x, y, 3 + p * (focus ? 20 : 12), 0, TAU);
          ctx.lineWidth = 1.2; ctx.strokeStyle = rgba(col, 1); ctx.stroke();
        }
      }
      ctx.globalAlpha = a;
      ctx.beginPath(); ctx.arc(x, y, focus || home ? 3.6 : 2.6, 0, TAU); ctx.fillStyle = rgba(col, 1); ctx.fill();
      ctx.beginPath(); ctx.arc(x, y, focus ? 1.6 : 1.1, 0, TAU); ctx.fillStyle = "#fff"; ctx.fill();
    }
    ctx.globalAlpha = 1;

    layoutCards(dt);
    ctx.lineWidth = 1;
    for (const c of cards) {
      if (!c.on || c.op <= 0.02) continue;
      const ex = c.x + c.ax * c.s, ey = c.y + c.ay * c.s;
      ctx.strokeStyle = rgba(theme.ink, (0.38 * c.op).toFixed(3));
      ctx.beginPath(); ctx.moveTo(c.px, c.py); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.fillStyle = rgba(theme.ink, (0.7 * c.op).toFixed(3));
      ctx.beginPath(); ctx.arc(ex, ey, 2, 0, TAU); ctx.fill();
    }
  }

  const ap = [0, 0, 0];
  function arcPoint(arc, s) {
    const k1 = Math.sin((1 - s) * arc.w) / arc.sinW, k2 = Math.sin(s * arc.w) / arc.sinW;
    const h = 1 + arc.lift * Math.sin(Math.PI * s);
    return rotate((arc.a[0] * k1 + arc.b[0] * k2) * h, (arc.a[1] * k1 + arc.b[1] * k2) * h, (arc.a[2] * k1 + arc.b[2] * k2) * h, ap);
  }
  function drawArc(arc, tail, head) {
    const STEPS = 30, strong = arc.kind === "team", col = strong ? theme.team : theme.lilac;
    let px = 0, py = 0, prevOk = false;
    for (let i = 0; i <= STEPS; i++) {
      const s = tail + ((head - tail) * i) / STEPS;
      const p = arcPoint(arc, s);
      const ok = p[2] > 0 || p[0] * p[0] + p[1] * p[1] > 1;
      const x = cx + R * p[0], y = cy - R * p[1];
      if (ok && prevOk) {
        const f = i / STEPS;
        ctx.strokeStyle = rgba(col, ((strong ? 0.1 : 0.06) + (strong ? 0.9 : 0.5) * f * f).toFixed(3));
        ctx.lineWidth = (strong ? 0.9 : 0.7) + (strong ? 1.4 : 0.8) * f;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y); ctx.stroke();
      }
      px = x; py = y; prevOk = ok;
    }
    if (prevOk && head < 1 && !reduced) {
      ctx.drawImage(strong ? theme.glowTeam : theme.glowLilac, px - 9, py - 9, 18, 18);
      ctx.beginPath(); ctx.arc(px, py, 1.6, 0, TAU); ctx.fillStyle = "#fff"; ctx.fill();
    }
  }

  /* ---------- Motion ---------- */
  function step(dt) {
    time += dt;
    if (dragging) return;
    if (tween) {
      const t = clamp((time - tween.start) / tween.dur, 0, 1), e = easeInOut(t);
      yaw = tween.y0 + (tween.y1 - tween.y0) * e;
      tilt = tween.t0 + (tween.t1 - tween.t0) * e;
      if (t === 1) { tween = null; vel = 0; }
      return;
    }
    // A gentle drift while holding on a place; a fling decays back to it.
    const target = hovered ? 0 : 0.025;
    vel += (target - vel) * (1 - Math.exp(-dt * (hovered ? 4 : 1.2)));
    yaw += vel * dt;
  }

  const fmt = (tz) => { try { return new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: tz }).format(new Date()); } catch { return ""; } };
  function focusCity(id) {
    const c = cityById[id]; if (!c) return;
    if (id !== focusId) { prevId = focusId; focusId = id; }
    const d = wrapPi(-c.lon * DEG - yaw);
    const tiltTo = clamp(c.lat * DEG * 0.8, -0.45, 0.62);
    cards.forEach((k) => k.el.classList.toggle("is-focus", k.city.id === id));
    legend.forEach((b) => b.classList.toggle("is-on", b.classList.contains(`is-${c.kind}`)));
    const t = fmt(c.tz);
    if (readout) readout.innerHTML = `Now showing <b>${c.name}</b>${t ? ` · ${t} local` : ""}`;
    if (reduced) { yaw += d; tilt = tiltTo; tween = null; draw(); return; }
    tween = { y0: yaw, y1: yaw + d, t0: tilt, t1: tiltTo, start: time, dur: clamp(0.9 + Math.abs(d) * 0.5, 1.1, 2.3) };
    play();
  }

  /* ---------- Tour ---------- */
  let tourIdx = 0, tourTimer = 0, pausedUntil = 0, onScreen = false;
  const tourTick = () => {
    if (!onScreen || document.hidden || hovered || dragging || performance.now() < pausedUntil) return;
    tourIdx = (tourIdx + 1) % TOUR.length;
    focusCity(TOUR[tourIdx]);
  };
  const userPause = (ms = 9000) => { pausedUntil = performance.now() + ms; };

  /* ---------- Size ---------- */
  function resize() {
    const box = wrap.getBoundingClientRect();
    W = box.width; H = box.height;
    if (!W || !H) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    const narrow = W < 560;
    R = Math.min(W * (narrow ? 0.4 : 0.36), H * (narrow ? 0.36 : 0.35));
    cx = W / 2; cy = H / 2;
    measureCards();
    draw();
  }

  /* ---------- Input ---------- */
  canvas.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    dragging = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), v: 0, moved: false };
    tween = null;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!dragging) { canvas.style.cursor = hitPin(e) ? "pointer" : ""; return; }
    const now = performance.now(), dx = e.clientX - dragging.x, dy = e.clientY - dragging.y;
    if (!dragging.moved && Math.hypot(e.clientX - dragging.x0, e.clientY - dragging.y0) > 5) { dragging.moved = true; canvas.classList.add("is-dragging"); }
    if (!dragging.moved) return;
    const dyaw = dx / R;
    yaw += dyaw;
    tilt = clamp(tilt + (dy / R) * 0.6, -0.3, 0.85);
    const dt = Math.max(1, now - dragging.t) / 1000;
    dragging.v = dragging.v * 0.6 + (dyaw / dt) * 0.4;
    dragging.x = e.clientX; dragging.y = e.clientY; dragging.t = now;
    if (reduced) draw();
  });
  const release = (e) => {
    if (!dragging) return;
    const d = dragging; dragging = null;
    canvas.classList.remove("is-dragging");
    userPause();
    if (!d.moved) { const c = hitPin(e); if (c) focusCity(c.id); return; }
    vel = performance.now() - d.t > 90 ? 0 : clamp(d.v, -6, 6);
  };
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);
  function hitPin(e) {
    const box = canvas.getBoundingClientRect(), mx = e.clientX - box.left, my = e.clientY - box.top;
    let best = null, bestD = 22;
    for (const c of CITIES) {
      if (c.p[2] < 0.1) continue;
      const d = Math.hypot(cx + R * c.p[0] - mx, cy - R * c.p[1] - my);
      if (d < bestD) { bestD = d; best = c; }
    }
    return best;
  }
  cards.forEach((c) => {
    c.el.addEventListener("pointerenter", () => { hovered++; });
    c.el.addEventListener("pointerleave", () => { hovered = Math.max(0, hovered - 1); });
    c.el.querySelector("button").addEventListener("click", () => { userPause(); focusCity(c.city.id); });
  });
  legend.forEach((b) => b.addEventListener("click", () => {
    const id = b.dataset.globeGo;
    // Each row walks its own group: home, then the teams, then the road.
    const group = TOUR.filter((x, i) => TOUR.indexOf(x) === i && cityById[x].kind === cityById[id].kind);
    const cur = cityById[focusId]?.kind === cityById[id].kind ? group.indexOf(focusId) : -1;
    const next = group[(cur + 1) % group.length];
    tourIdx = TOUR.indexOf(next);
    userPause();
    focusCity(next);
  }));

  /* ---------- Loop ---------- */
  let raf = 0, last = 0;
  function frame(now) {
    raf = 0;
    const dt = Math.min((now - last) / 1000, 0.05); last = now;
    step(dt);
    draw(dt);
    if (onScreen && !document.hidden) raf = requestAnimationFrame(frame);
  }
  function play() {
    if (reduced || raf || !onScreen || document.hidden) return;
    last = performance.now(); raf = requestAnimationFrame(frame);
  }
  new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    if (onScreen) { play(); if (!tourTimer && !reduced) tourTimer = setInterval(tourTick, TOUR_MS); }
    else { clearInterval(tourTimer); tourTimer = 0; }
  }, { threshold: 0.15 }).observe(wrap);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) play(); });

  readTheme();
  new ResizeObserver(resize).observe(wrap);
  resize();
  if (document.fonts) document.fonts.ready.then(() => { measureCards(); draw(); });
  wrap.classList.add("is-ready");
  focusCity(TOUR[0]);
  if (reduced) { cards.forEach((c) => { c.show = wanted(c) ? 1 : 0; }); draw(); }
  setInterval(() => { if (!document.hidden && onScreen && focusId) { const c = cityById[focusId]; const t = fmt(c.tz); if (readout) readout.innerHTML = `Now showing <b>${c.name}</b>${t ? ` · ${t} local` : ""}`; } }, 30000);
})();
