/* next-c-nav: context pill header + text scramble (agent C: more-work, case-*.html, cv.html).
   Ported from the hub demos context-nav-pill and text-scramble.
   - Case pages read their sections from the case nav links; other pages from [data-nc-section].
   - The page name comes from <body data-nc-page>. */
(() => {
  const html = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const caseNav = document.querySelector('.case-nav');
  const premNav = document.querySelector('.premium-nav');
  const head = caseNav || premNav;
  if (!head) return;
  html.classList.add('nc-js');

  const icon = (paths, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
  const LUCIDE = {
    chevronDown: '<path d="m6 9 6 6 6-6"/>',
    arrowLeft: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
    arrowUpRight: '<path d="M7 7h10v10"/><path d="M7 17 17 7"/>',
  };
  const clean = (s) => s.replace(/[↗←→↓]/g, '').replace(/\s+/g, ' ').trim();
  const pageName = document.body.dataset.ncPage || clean(document.title.split(/[—|-]/)[0]);

  /* ── Sections ── */
  let sections = [];
  if (caseNav) {
    const top = document.getElementById('overview') || document.querySelector('main section');
    if (top) sections.push({ el: top, label: pageName });
    caseNav.querySelectorAll('nav a[href^="#"]').forEach((a) => {
      const el = document.getElementById(a.getAttribute('href').slice(1));
      if (el && !sections.some((s) => s.el === el)) sections.push({ el, label: clean(a.textContent) });
    });
  } else {
    document.querySelectorAll('[data-nc-section]').forEach((el) => sections.push({ el, label: el.dataset.ncSection }));
  }
  sections.sort((a, b) => (a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
  if (!sections.length) return;

  /* ── Pill markup ── */
  const ctaSrc = caseNav ? caseNav.querySelector('.contact') : premNav.querySelector('.nav-contact');
  const pages = [];
  if (caseNav) {
    const back = caseNav.querySelector('.back');
    if (back) pages.push({ href: back.getAttribute('href'), label: clean(back.textContent).split('/').pop().trim() || 'Selected work', back: true });
  } else {
    premNav.querySelectorAll('nav a').forEach((a) => {
      const here = new URL(a.href, location.href).pathname === location.pathname;
      if (!here) pages.push({ href: a.getAttribute('href'), label: clean(a.textContent) });
    });
  }

  const menuHTML = `<details class="nc-menu">
      <summary aria-label="Current section. Jump to a section"><span class="nc-dot" aria-hidden="true"></span><span class="nc-name"><span class="nc-name__t"></span></span>${icon(LUCIDE.chevronDown, 'nc-chev')}</summary>
      <div class="nc-menu__panel" role="navigation" aria-label="Sections"></div>
    </details>`;
  let pill;
  if (caseNav) {
    pill = document.createElement('div');
    pill.className = 'nc-pill';
    pill.innerHTML = `
    <a class="nc-pill__mark" href="./index.html" aria-label="Irene Porro, home"><span>I</span><span>P</span></a>
    ${menuHTML}
    ${ctaSrc ? `<a class="nc-pill__cta" href="${ctaSrc.getAttribute('href')}"><span>${clean(ctaSrc.textContent)}</span></a>` : ''}`;
  } else {
    // The header itself becomes the pill: the menu sits between the logo and the contact button.
    pill = premNav;
    premNav.querySelector('#premium-menu').insertAdjacentHTML('afterend', menuHTML);
  }
  const menu = pill.querySelector('.nc-menu');
  const panel = pill.querySelector('.nc-menu__panel');
  const nameBox = pill.querySelector('.nc-name');
  nameBox.firstElementChild.textContent = sections[0].label;

  sections.forEach((s, i) => {
    if (!s.el.id) s.el.id = `nc-section-${i}`;
    const a = document.createElement('a');
    a.href = `#${s.el.id}`;
    a.innerHTML = `<b>${String(i).padStart(2, '0')}</b><span>${s.label}</span><i></i>`;
    panel.append(a);
  });
  const links = [...panel.children];
  if (pages.length) {
    const sep = document.createElement('div'); sep.className = 'nc-menu__sep'; sep.setAttribute('aria-hidden', 'true'); panel.append(sep);
    pages.forEach((p) => {
      const a = document.createElement('a');
      a.className = 'nc-menu__page'; a.href = p.href;
      a.innerHTML = `<b>${icon(p.back ? LUCIDE.arrowLeft : LUCIDE.arrowUpRight)}</b><span>${p.label}</span>`;
      panel.append(a);
    });
  }
  if (caseNav) { document.body.append(pill); pill.inert = true; }

  /* ── Slot-machine roll of the current section name ── */
  let current = -1, nameEl = nameBox.firstElementChild;
  const label = (i) => `${i > 0 ? `<b>${String(i).padStart(2, '0')}</b>` : ''}${sections[i].label}`;
  function setCurrent(i, dir) {
    if (i === current) return;
    const first = current === -1;
    current = i;
    links.forEach((a, n) => a.setAttribute('aria-current', n === i ? 'true' : 'false'));
    const next = document.createElement('span');
    next.className = 'nc-name__t'; next.innerHTML = label(i);
    nameBox.append(next);
    if (next.scrollWidth) nameBox.style.setProperty('--w', `${Math.ceil(next.scrollWidth) + 1}px`);
    const old = nameEl; nameEl = next;
    if (reduce || first || !old) { old && old !== next && old.remove(); return; }
    const opts = { duration: 560, easing: 'cubic-bezier(.2, .8, .2, 1)' };
    next.animate([{ transform: `translateY(${dir * 110}%)`, opacity: 0 }, { transform: 'none', opacity: 1 }], opts);
    old.animate([{ transform: 'none', opacity: 1 }, { transform: `translateY(${-dir * 110}%)`, opacity: 0 }], { ...opts, fill: 'forwards' })
      .finished.then(() => old.remove(), () => old.remove());
  }

  // The menu is display:none until the header collapses, so its label can only be measured once shown.
  const remeasure = () => { const w = Math.ceil(nameEl.scrollWidth); if (w) nameBox.style.setProperty('--w', `${w + 1}px`); };

  /* ── Scroll: the full header gives way to the pill ── */
  const LINE = 0.4;
  let lastY = scrollY, ticking = false;
  function update() {
    ticking = false;
    const y = scrollY, dir = y >= lastY ? 1 : -1; lastY = y;
    let shown;
    if (caseNav) {
      const h = caseNav.offsetHeight, p = Math.min(1, Math.max(0, y / h));
      if (!reduce) [...caseNav.children].forEach((c) => { c.style.opacity = (1 - p * 0.9).toFixed(3); });
      shown = y > h * 0.7;
    } else {
      shown = y > Math.min(160, innerHeight * 0.18);
      const was = premNav.classList.contains('nc-pill-mode');
      premNav.classList.toggle('nc-pill-mode', shown);
      if (shown && !was) remeasure();
    }
    if (!shown && menu.open) menu.open = false;
    if (caseNav) { pill.classList.toggle('is-shown', shown); pill.inert = !shown; }
    const line = innerHeight * LINE;
    let idx = 0;
    sections.forEach((s, n) => { const r = s.el.getBoundingClientRect(); if (r.height && r.top <= line) idx = n; });
    setCurrent(idx, dir);
  }
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => {
    remeasure();
    update();
  });
  update();

  /* ── Glide to a section ── */
  let tween = 0;
  function glideTo(y, ms = 900) {
    cancelAnimationFrame(tween);
    y = Math.max(0, Math.min(y, document.documentElement.scrollHeight - innerHeight));
    if (reduce) { scrollTo({ top: y, behavior: 'instant' }); return; }
    const from = scrollY, t0 = performance.now();
    const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
    const stop = () => cancelAnimationFrame(tween);
    addEventListener('wheel', stop, { once: true, passive: true });
    addEventListener('touchstart', stop, { once: true, passive: true });
    const step = (t) => {
      const k = Math.min(1, (t - t0) / ms);
      scrollTo({ top: from + (y - from) * ease(k), behavior: 'instant' });
      if (k < 1) tween = requestAnimationFrame(step);
    };
    tween = requestAnimationFrame(step);
  }
  const OFFSET = 84;
  const sectionY = (el, i) => (i === 0 ? 0 : el.getBoundingClientRect().top + scrollY - OFFSET);

  function closeMenu() {
    if (!menu.open) return;
    if (reduce) { menu.open = false; return; }
    panel.animate([{ opacity: 1, transform: 'translateX(-50%)' }, { opacity: 0, transform: 'translateX(-50%) translateY(-6px) scale(.96)' }], { duration: 180, easing: 'ease-in' })
      .finished.then(() => { menu.open = false; });
  }
  menu.querySelector('summary').addEventListener('click', (e) => {
    if (menu.open) { e.preventDefault(); closeMenu(); return; }
    if (!reduce) requestAnimationFrame(() => panel.animate([{ opacity: 0, transform: 'translateX(-50%) translateY(-8px) scale(.94)' }, { opacity: 1, transform: 'translateX(-50%)' }], { duration: 420, easing: 'cubic-bezier(.2, .9, .3, 1.15)' }));
  });
  links.forEach((a, i) => a.addEventListener('click', (e) => {
    e.preventDefault(); closeMenu();
    glideTo(sectionY(sections[i].el, i));
    history.replaceState(null, '', i === 0 ? location.pathname : a.getAttribute('href'));
  }));
  document.addEventListener('pointerdown', (e) => { if (!menu.contains(e.target)) closeMenu(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.open) { closeMenu(); menu.querySelector('summary').focus(); } });
})();

/* ── Text scramble on nav hover ─────────────────────────────────────── */
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const WIDE = 'ABCDEFGHJKMNPQRSTUVWXYZ0123456789#%&*+=<>?/\\$@';
  const NARROW = '!|:;.,\'1ijl';
  const pick = (set) => set[(Math.random() * set.length) | 0];
  const SELECTOR = ['.premium-nav nav a', '.premium-nav .nav-contact', '.case-nav nav a', '.case-nav .back span', '.case-nav .contact',
    '.nc-menu__panel a > span', '.nc-pill__cta > span'].join(',');

  function prepare(el) {
    if (el._sc) return;
    // In a flex or grid box every word would become its own item (and take the gap), so scramble an inner span.
    if (/flex|grid/.test(getComputedStyle(el).display)) {
      const inner = document.createElement('span');
      [...el.childNodes].forEach((n) => { if (n.nodeType === Node.TEXT_NODE && n.textContent.trim()) { const sp = inner.cloneNode(); n.replaceWith(sp); sp.append(n); } });
    }
    const host = el.closest('a') || el;
    if (!host.hasAttribute('aria-label')) host.setAttribute('aria-label', host.textContent.replace(/[↗←→]/g, '').replace(/\s+/g, ' ').trim());
    const chars = [];
    const walk = (node) => [...node.childNodes].forEach((child) => {
      if (child.nodeType === Node.ELEMENT_NODE) { if (!child.matches('svg')) walk(child); return; }
      if (child.nodeType !== Node.TEXT_NODE) return;
      const frag = document.createDocumentFragment();
      child.textContent.split(/(\s+)/).forEach((part) => {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.append(part); return; }
        const w = document.createElement('span'); w.className = 'sc-w'; w.setAttribute('aria-hidden', 'true');
        for (const ch of part) { const c = document.createElement('span'); c.className = 'sc-c'; c.textContent = ch; w.append(c); chars.push({ el: c, ch }); }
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
    el._sc.chars.forEach((c) => { c.el.style.width = ''; });
    el._sc.chars.forEach((c) => { const w = c.el.getBoundingClientRect().width / fs; c.w = w; if (w) c.el.style.width = w.toFixed(4) + 'em'; });
  }
  const active = new Set();
  let raf = 0;
  const kick = () => { if (!raf && !document.hidden) raf = requestAnimationFrame(tick); };
  function scramble(el) {
    const sc = el._sc;
    if (!sc || sc.running) return;
    if (sc.chars.some((c) => !c.w)) measure(el); // was hidden (mobile drawer, closed menu) when first measured
    const n = sc.chars.length, stagger = Math.max(14, Math.min(34, 520 / n));
    sc.chars.forEach((c, i) => {
      c.start = i * stagger; c.end = c.start + 280 + Math.random() * 320; c.next = 0;
      c.set = c.w < 0.36 ? NARROW : WIDE;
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
        if (t >= c.end) { if (c.el.className !== 'sc-c') { c.el.textContent = c.ch; c.el.className = 'sc-c'; } done++; return; }
        if (t < c.start) return;
        if (now >= c.next) { c.el.textContent = /[↗←→]/.test(c.ch) ? c.ch : pick(c.set); c.el.className = 'sc-c is-scr'; c.next = now + 45 + Math.random() * 40; }
      });
      if (done === sc.chars.length) { sc.running = false; active.delete(el); }
    });
    if (active.size) kick();
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { active.forEach((el) => (el._sc.t0 = performance.now() - 10000)); kick(); } });

  const ready = document.fonts ? document.fonts.ready : Promise.resolve();
  ready.then(() => setTimeout(() => {
    const items = [...document.querySelectorAll(SELECTOR)];
    items.forEach((el) => {
      prepare(el);
      const trigger = el.closest('a') || el;
      const run = () => scramble(el);
      trigger.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') run(); });
      trigger.addEventListener('focus', run);
    });
    let rt = 0;
    addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => items.forEach((el) => el._sc && !el._sc.running && measure(el)), 150); });
  }, 60));
})();
