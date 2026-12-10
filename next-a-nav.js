/* Agent A · header: the full bar collapses into a context pill once the hero has scrolled away.
   The pill shows [IP | current section (rolls like a slot machine) ⌄ | Message me]; the ⌄ opens a
   menu that glides to each section. On phones the pill keeps the hamburger, and tapping the name
   opens the same drawer. Nav links, the CTA and the menu items get a text scramble on hover/focus. */
(() => {
  const html = document.documentElement;
  const head = document.querySelector(".premium-nav");
  const menu = head?.querySelector("[data-ctx-menu]");
  if (!head || !menu) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const phone = matchMedia("(max-width: 760px)");
  const list = menu.querySelector("[data-ctx-list]");
  const nameBox = menu.querySelector("[data-ctx-name]");
  const summary = menu.querySelector("summary");
  const hero = document.querySelector(".premium-hero");
  const LINE = 0.4;

  /* ---------- Sections (every direct section of <main> with an id, plus the hero) ---------- */
  const LABELS = { "what-i-do": "What I do", work: "Selected work", "more-work": "More work", process: "Process", about: "About", contact: "Contact" };
  const labelOf = (s) => s.dataset.section || LABELS[s.id] || s.getAttribute("aria-label")?.split(/[,.:]/)[0]
    || s.querySelector(".kicker")?.textContent.trim() || (s.id ? s.id.replace(/[-_]/g, " ").replace(/^./, (c) => c.toUpperCase()) : "Section");
  let sections = [];
  function collect() {
    sections = [...document.querySelectorAll("main > section")].filter((s) => s.id || s === hero);
    list.innerHTML = "";
    sections.forEach((s, i) => {
      const a = document.createElement("a");
      a.href = s === hero ? "#top" : `#${s.id}`;
      a.innerHTML = `<b>${String(i).padStart(2, "0")}</b><span data-scramble>${labelOf(s)}</span><i></i>`;
      list.append(a);
    });
    const sep = document.createElement("div"); sep.className = "ctx-sep"; list.append(sep);
    const cv = document.createElement("a");
    cv.href = "./cv.html";
    cv.innerHTML = '<b>CV</b><span data-scramble>Resume</span><svg class="a-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7h10v10" /><path d="M7 17 17 7" /></svg>';
    list.append(cv);
  }
  collect();
  const links = () => [...list.querySelectorAll("a")].slice(0, sections.length);

  /* ---------- Rolling name ---------- */
  let current = -1, nameEl = nameBox.firstElementChild, nameW = 0;
  const label = (i) => `${i > 0 ? `<b>${String(i).padStart(2, "0")}</b>` : ""}${labelOf(sections[i])}`;
  function setCurrent(i, dir) {
    if (i === current || !sections[i]) return;
    current = i;
    links().forEach((a, n) => a.setAttribute("aria-current", n === i ? "true" : "false"));
    const next = document.createElement("span");
    next.className = "ctx-name__t"; next.innerHTML = label(i);
    nameBox.append(next);
    nameW = Math.ceil(next.scrollWidth);
    nameBox.style.setProperty("--w", `${nameW}px`);
    sizePill();
    const old = nameEl; nameEl = next;
    if (reduce || !old || !head.classList.contains("is-pill")) { old?.remove(); return; }
    const opts = { duration: 850, easing: "cubic-bezier(.16, 1, .3, 1)" };
    next.animate([{ transform: `translateY(${dir * 100}%)`, opacity: 0, filter: "blur(2px)" }, { transform: "none", opacity: 1, filter: "blur(0)" }], opts);
    old.animate([{ transform: "none", opacity: 1, filter: "blur(0)" }, { transform: `translateY(${-dir * 100}%)`, opacity: 0, filter: "blur(2px)" }], { duration: 600, easing: "cubic-bezier(.65, 0, .35, 1)", fill: "forwards" })
      .finished.then(() => old.remove(), () => old.remove());
  }

  /* ---------- Pill width: measured from what is visible in pill mode ---------- */
  function sizePill() {
    if (!head.classList.contains("is-pill")) return;
    const cs = getComputedStyle(head);
    const gap = parseFloat(cs.columnGap) || 0;
    const parts = [head.querySelector(".premium-logo"), menu, head.querySelector(".nav-contact"), head.querySelector(".premium-menu-button")]
      .filter((el) => el && getComputedStyle(el).display !== "none");
    let w = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + parseFloat(cs.borderLeftWidth) + parseFloat(cs.borderRightWidth) + gap * (parts.length - 1);
    parts.forEach((el) => {
      if (el === menu) {
        const sum = summary.getBoundingClientRect().width, box = nameBox.getBoundingClientRect().width;
        w += sum - box + nameW;
      } else w += el.getBoundingClientRect().width;
    });
    head.style.setProperty("--pill-w", `${Math.ceil(w + 2)}px`);
  }

  /* ---------- Scroll ---------- */
  let lastY = scrollY, ticking = false;
  function update() {
    ticking = false;
    const y = scrollY, dir = y >= lastY ? 1 : -1; lastY = y;
    const heroBottom = hero ? hero.getBoundingClientRect().bottom : innerHeight;
    const pill = heroBottom < innerHeight * 0.55;
    if (pill !== head.classList.contains("is-pill")) {
      if (!pill) { closeMenu(true); closeDrawer(); }
      head.classList.toggle("is-pill", pill);
      // The name was measured while hidden (width 0): measure it now that the pill shows it.
      if (pill) requestAnimationFrame(() => { if (nameEl) { nameW = Math.ceil(nameEl.scrollWidth); nameBox.style.setProperty("--w", `${nameW}px`); } sizePill(); });
    }
    const line = innerHeight * LINE;
    let idx = 0;
    sections.forEach((s, n) => { if (s.getBoundingClientRect().top <= line) idx = n; });
    setCurrent(idx, dir);
  }
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", () => { onScroll(); requestAnimationFrame(sizePill); });
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => { const c = current; current = -1; setCurrent(Math.max(0, c), 1); sizePill(); });
  update();

  /* ---------- Menu ---------- */
  const panel = list;
  function closeMenu(instant) {
    if (!menu.open) return;
    if (reduce || instant) { menu.open = false; return; }
    panel.animate([{ opacity: 1, transform: "translateX(-50%)" }, { opacity: 0, transform: "translateX(-50%) translateY(-6px) scale(.96)" }], { duration: 320, easing: "cubic-bezier(.65, 0, .35, 1)" })
      .finished.then(() => { menu.open = false; });
  }
  const drawerBtn = head.querySelector(".premium-menu-button");
  const drawer = document.getElementById("premium-menu");
  function closeDrawer() { if (drawer?.classList.contains("open")) drawerBtn?.click(); }
  summary.addEventListener("click", (e) => {
    if (phone.matches) { e.preventDefault(); drawerBtn?.click(); return; } // phones: the name opens the drawer
    if (menu.open) { e.preventDefault(); closeMenu(); return; }
    if (!reduce) requestAnimationFrame(() => panel.animate([{ opacity: 0, transform: "translateX(-50%) translateY(-8px) scale(.94)" }, { opacity: 1, transform: "translateX(-50%)" }], { duration: 700, easing: "cubic-bezier(.16, 1, .3, 1)" }));
  });
  list.addEventListener("click", (e) => {
    const a = e.target.closest("a");
    if (!a) return;
    closeMenu(true);
    const href = a.getAttribute("href");
    if (!href.startsWith("#")) return;
    e.preventDefault();
    const target = href === "#top" ? 0 : (document.querySelector(href)?.getBoundingClientRect().top ?? 0) + scrollY;
    scrollTo({ top: target, behavior: reduce ? "auto" : "smooth" });
    history.replaceState(null, "", href);
  });
  document.addEventListener("pointerdown", (e) => { if (!menu.contains(e.target)) closeMenu(); });
  addEventListener("keydown", (e) => { if (e.key === "Escape" && menu.open) { closeMenu(); summary.focus(); } });

  /* ---------- Text scramble ---------- */
  if (reduce) return;
  const WIDE = "ABCDEFGHJKMNPQRSTUVWXYZ0123456789#%&*+=<>?/$@";
  const NARROW = "!|:;.,'1ijl";
  const pick = (set) => set[(Math.random() * set.length) | 0];
  function prepare(el) {
    if (el._sc) return;
    el.setAttribute("aria-label", el.textContent.replace(/\s+/g, " ").trim());
    const chars = [];
    const walk = (node) => [...node.childNodes].forEach((child) => {
      if (child.nodeType === Node.ELEMENT_NODE) { walk(child); return; }
      if (child.nodeType !== Node.TEXT_NODE) return;
      const frag = document.createDocumentFragment();
      child.textContent.split(/(\s+)/).forEach((part) => {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.append(part); return; }
        const w = document.createElement("span"); w.className = "sc-w"; w.setAttribute("aria-hidden", "true");
        for (const ch of part) { const c = document.createElement("span"); c.className = "sc-c"; c.textContent = ch; w.append(c); chars.push({ el: c, ch }); }
        frag.append(w);
      });
      child.replaceWith(frag);
    });
    walk(el);
    el._sc = { chars, t0: 0, running: false };
    measure(el);
  }
  function measure(el) {
    const fs = parseFloat(getComputedStyle(el).fontSize) || 13;
    el._sc.chars.forEach((c) => { c.el.style.width = ""; });
    el._sc.chars.forEach((c) => { const w = c.el.getBoundingClientRect().width / fs; c.w = w; if (w) c.el.style.width = `${w.toFixed(4)}em`; });
  }
  const active = new Set();
  let raf = 0;
  const kick = () => { if (!raf && !document.hidden) raf = requestAnimationFrame(tick); };
  function scramble(el, mode = "hover", delay = 0) {
    prepare(el);
    const sc = el._sc;
    if (!sc.chars[0]?.w) measure(el);
    if (sc.running && mode === "hover") return;
    const n = sc.chars.length, stagger = Math.max(22, Math.min(42, 640 / n));
    sc.chars.forEach((c, i) => {
      c.start = delay + i * stagger + (mode === "decode" ? Math.random() * 50 : 0);
      c.end = c.start + 380 + Math.random() * 280;
      c.next = 0;
      c.set = c.w < 0.36 ? NARROW : WIDE;
      if (mode === "decode") { c.el.textContent = pick(c.set); c.el.className = "sc-c is-scr is-pre"; }
    });
    sc.t0 = performance.now(); sc.running = true;
    active.add(el); kick();
  }
  function tick(now) {
    raf = 0;
    active.forEach((el) => {
      const sc = el._sc, t = now - sc.t0;
      let done = 0;
      sc.chars.forEach((c) => {
        if (t >= c.end) { if (c.el.className !== "sc-c") { c.el.textContent = c.ch; c.el.className = "sc-c"; } done++; return; }
        if (t < c.start) return;
        if (now >= c.next) { c.el.textContent = pick(c.set); c.el.className = "sc-c is-scr"; c.next = now + 75 + Math.random() * 45; }
      });
      if (done === sc.chars.length) { sc.running = false; active.delete(el); }
    });
    if (active.size) kick();
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { active.forEach((el) => (el._sc.t0 = performance.now() - 10000)); kick(); } });
  const targets = () => [...head.querySelectorAll("[data-scramble]")];
  head.addEventListener("pointerover", (e) => {
    const host = e.target.closest("a");
    if (!host || !head.contains(host) || host.contains(e.relatedTarget)) return;
    const el = host.matches("[data-scramble]") ? host : host.querySelector("[data-scramble]");
    if (el) scramble(el);
  });
  head.addEventListener("focusin", (e) => {
    const host = e.target.closest("a");
    const el = host && (host.matches("[data-scramble]") ? host : host.querySelector("[data-scramble]"));
    if (el) scramble(el);
  });
  // The top-level links decode once, when the hero starts.
  const decode = () => (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => {
    targets().filter((el) => !list.contains(el) && el.offsetParent).forEach((el, i) => scramble(el, "decode", 300 + i * 120));
  });
  if (html.classList.contains("hero-go")) decode();
  else new MutationObserver((_, mo) => { if (html.classList.contains("hero-go")) { mo.disconnect(); decode(); } }).observe(html, { attributes: true, attributeFilter: ["class"] });
  addEventListener("resize", () => targets().forEach((el) => el._sc && !el._sc.running && measure(el)));
})();
