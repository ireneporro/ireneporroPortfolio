/* More work: soft scroll reveals, a hover drift on the covers, a filter that fades the cards out and back in
   with a stagger while the grid height eases, and the cover → case hero view transition.
   With prefers-reduced-motion (no .motion class) the filter just swaps and nothing moves. */
(() => {
  const html = document.documentElement;
  const motion = html.classList.contains("motion");
  const grid = document.querySelector(".mw-grid");
  const cards = [...grid.querySelectorAll(".mw-card")];
  const buttons = [...document.querySelectorAll(".mw-filter button")];
  const main = document.querySelector("main");
  const foot = document.querySelector(".mw-foot");
  const STEP = 0.08; // stagger, s

  const byPosition = (a, b) => { const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect(); return (ra.top - rb.top) || (ra.left - rb.left); };

  /* ── Scroll reveal: cards entering together stagger in reading order ── */
  let io = null;
  if (motion) {
    let batch = [], queued = 0;
    io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); batch.push(e.target); } });
      if (!batch.length || queued) return;
      queued = requestAnimationFrame(() => {
        batch.sort(byPosition).forEach((c, i) => { c.style.setProperty("--d", `${Math.min(i, 4) * STEP}s`); c.classList.add("is-in"); });
        batch = []; queued = 0;
      });
    }, { threshold: 0.1, rootMargin: "0px 0px -6% 0px" });
    cards.forEach((c) => io.observe(c));
  }

  /* ── Hover: the artwork inside the cover drifts a little toward the pointer ── */
  if (motion && matchMedia("(hover: hover) and (pointer: fine)").matches) {
    const live = new Set();
    let raf = 0;
    const loop = () => {
      live.forEach((s) => {
        s.x += (s.tx - s.x) * 0.08; s.y += (s.ty - s.y) * 0.08;
        s.stage.style.setProperty("--mx", `${s.x.toFixed(2)}px`);
        s.stage.style.setProperty("--my", `${s.y.toFixed(2)}px`);
        if (!s.on && Math.abs(s.x) + Math.abs(s.y) < 0.05) { s.stage.style.removeProperty("--mx"); s.stage.style.removeProperty("--my"); live.delete(s); }
      });
      raf = live.size ? requestAnimationFrame(loop) : 0;
    };
    cards.forEach((card) => {
      const stage = card.querySelector(".c-stage, .mcv__art, .bx-art");
      if (!stage) return;
      const s = { stage, x: 0, y: 0, tx: 0, ty: 0, on: false };
      card.addEventListener("pointermove", (e) => {
        const r = card.querySelector(".cv2, .mcv").getBoundingClientRect();
        s.tx = ((e.clientX - r.left) / r.width - 0.5) * 16;
        s.ty = ((e.clientY - r.top) / r.height - 0.5) * 12;
        s.on = true; live.add(s); if (!raf) raf = requestAnimationFrame(loop);
      });
      card.addEventListener("pointerleave", () => { s.tx = s.ty = 0; s.on = false; if (!raf && live.size) raf = requestAnimationFrame(loop); });
    });
  }

  /* ── Filter ── */
  const matches = (card, f) => f === "all" || card.dataset.cats.split(" ").includes(f);
  cards.forEach((c) => { if (c.classList.contains("is-wide")) c.dataset.wide = "1"; });
  let timers = [];
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));

  function apply(filter) {
    buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.filter === filter)));
    // The featured card only spans both columns in the full view.
    const wideOk = filter === "all";
    const swap = () => cards.forEach((c) => {
      c.hidden = !matches(c, filter);
      c.classList.toggle("is-wide", wideOk && c.dataset.wide === "1");
    });
    if (!motion) { swap(); cards.forEach((c) => c.classList.add("is-in")); return; }

    timers.forEach(clearTimeout); timers = [];
    cards.forEach((c) => c.classList.remove("is-pre"));
    // Hold the page height while the grid changes, so the chips stay under the pointer; released on scroll.
    if (!main.style.minHeight) main.style.minHeight = `${main.offsetHeight}px`;
    const from = grid.offsetHeight;
    grid.style.height = `${from}px`;

    // 1 · Fade out what is on screen, in reading order.
    const shown = cards.filter((c) => !c.hidden).sort(byPosition);
    const onScreen = shown.filter((c) => { const r = c.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; });
    shown.forEach((c) => { const i = onScreen.indexOf(c); c.style.setProperty("--ld", `${Math.max(0, Math.min(i, 4)) * 0.05}s`); c.classList.add("is-leaving"); });
    const outMs = shown.length ? 470 + Math.min(onScreen.length, 4) * 50 : 0;

    later(() => {
      // 2 · Swap, measure the new height and ease the grid to it.
      swap();
      cards.forEach((c) => { c.classList.remove("is-leaving"); c.style.removeProperty("--ld"); });
      const incoming = cards.filter((c) => !c.hidden);
      incoming.forEach((c) => { c.classList.add("is-pre", "is-in"); if (io) io.unobserve(c); });
      grid.style.height = "auto";
      const to = grid.offsetHeight;
      grid.style.height = `${from}px`;
      grid.offsetHeight; // commit the start height
      grid.classList.add("is-sizing");
      grid.style.height = `${to}px`;
      later(() => { grid.classList.remove("is-sizing"); grid.style.height = ""; }, 900);

      // 3 · Fade the new set in with a stagger.
      requestAnimationFrame(() => requestAnimationFrame(() => {
        incoming.sort(byPosition).forEach((c, i) => { c.style.setProperty("--d", `${Math.min(i, 5) * STEP}s`); c.classList.remove("is-pre"); });
      }));
    }, outMs);
  }
  buttons.forEach((b) => b.addEventListener("click", () => apply(b.dataset.filter)));
  addEventListener("scroll", () => {
    if (main.style.minHeight && !grid.classList.contains("is-sizing") && foot.getBoundingClientRect().bottom + 1 >= innerHeight) main.style.minHeight = "";
  }, { passive: true });

  /* ── View transition: the clicked cover morphs into the case hero (case-<slug>-cover on both ends) ── */
  let clicked = null;
  grid.addEventListener("click", (e) => { const a = e.target.closest(".mw-card > a"); clicked = a ? a.closest(".mw-card") : null; });
  addEventListener("pageswap", (e) => {
    if (!e.viewTransition || !clicked) return;
    const m = /case-([a-z0-9-]+)\.html/.exec(clicked.querySelector(":scope > a").getAttribute("href"));
    const cover = clicked.querySelector(".cv2, .mcv");
    if (m && cover) { cover.style.viewTransitionName = `case-${m[1]}-cover`; cover.style.viewTransitionClass = "nc-cover"; }
  });
  addEventListener("pageshow", () => { cards.forEach((c) => { const cv = c.querySelector(".cv2, .mcv"); if (cv) cv.style.viewTransitionName = ""; }); clicked = null; });
})();
