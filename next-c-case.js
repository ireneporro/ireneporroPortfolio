/* next-c-case: eased progress bar, reveals, heading fill hooks and the cover → hero view transition (agent C).
   Loaded in <head> (classic, small) so the pagereveal listener exists before the first render. */
(() => {
  const html = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hero = () => document.querySelector('[data-nc-hero]');

  /* ── View transitions ──
     The hero carries view-transition-name: case-<slug>-cover inline. It only morphs when enough of it is on
     screen; otherwise the cover would fly to (or from) a spot nobody can see, so the page just cross-fades. */
  const enoughInView = (el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.top < innerHeight - 24 && r.bottom > 24;
  };
  const keepName = (el, keep) => {
    if (!el) return;
    if (!el.dataset.ncVt) el.dataset.ncVt = el.style.viewTransitionName || getComputedStyle(el).viewTransitionName;
    el.style.viewTransitionName = keep ? el.dataset.ncVt : 'none';
  };
  addEventListener('pagereveal', (e) => {
    if (!e.viewTransition) return;
    html.classList.add('nc-vt-arrive');
    keepName(hero(), hero() && enoughInView(hero()));
    e.viewTransition.finished.finally(() => { keepName(hero(), true); });
  });
  addEventListener('pageswap', (e) => {
    if (!e.viewTransition) return;
    keepName(hero(), hero() && enoughInView(hero()));
  });
  addEventListener('pageshow', (e) => { if (e.persisted) keepName(hero(), true); });

  // Motion hooks are set before the first paint, so revealed figures never flash in and out.
  if (!reduce) html.classList.add('nc-motion');
  if (!reduce && 'IntersectionObserver' in window) html.classList.add('nc-rv');

  const ready = (fn) => (document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', fn) : fn());
  ready(() => {
    /* ── Reading progress bar: eased toward the scroll position ── */
    const bar = document.createElement('div');
    bar.className = 'nc-progress'; bar.setAttribute('aria-hidden', 'true');
    document.body.prepend(bar);
    if (!reduce) {
      let cur = 0, raf = 0, last = 0;
      const target = () => { const max = document.documentElement.scrollHeight - innerHeight; return max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0; };
      const frame = (now) => {
        const dt = Math.min(0.05, (now - (last || now)) / 1000 || 1 / 60); last = now;
        const t = target();
        cur += (t - cur) * (1 - Math.exp(-9 * dt));
        if (Math.abs(t - cur) < 0.0004) cur = t;
        bar.style.transform = `scaleX(${cur.toFixed(4)})`;
        raf = cur !== t && !document.hidden ? requestAnimationFrame(frame) : 0;
        if (!raf) last = 0;
      };
      const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
      addEventListener('scroll', kick, { passive: true });
      addEventListener('resize', kick);
      cur = target(); bar.style.transform = `scaleX(${cur.toFixed(4)})`;
    }

    /* ── Reveals: figures unblur and rise once, as they enter ── */
    if (html.classList.contains('nc-rv')) {
      const SEL = '.screen-stage > .screen-zoom:not([data-nc-hero]), .case-page .case-shot > .case-zoom, .case-page .case-image-grid figure > img, '
        + '.lg-classes > img, .lg-modal > img, .lg-browser, .model, .project-facts > div, .system-strip > *, .lg-phones figure, .wp-steps .wp-shot';
      const els = [...document.querySelectorAll(SEL)].filter((el) => !el.closest('.nc-morph'));
      let batch = [], flush = 0;
      const done = (el) => { el.classList.add('nc-done'); el.classList.remove('nc-in'); el.style.removeProperty('--nc-d'); };
      // Observe each figure's parent: Chrome reports an element with its own clip-path as not intersecting.
      const kids = new Map();
      els.forEach((el) => { const host = el.parentElement; if (!kids.has(host)) kids.set(host, []); kids.get(host).push(el); });
      const io = new IntersectionObserver((entries) => {
        entries.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); batch.push(...kids.get(e.target)); } });
        if (!batch.length || flush) return;
        flush = requestAnimationFrame(() => {
          // Elements entering together (a row of cards) stagger by 70 ms, in reading order.
          batch.sort((a, b) => { const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect(); return (ra.top - rb.top) || (ra.left - rb.left); });
          batch.forEach((el, i) => {
            el.style.setProperty('--nc-d', `${Math.min(i, 6) * 0.07}s`);
            el.classList.add('nc-in');
            setTimeout(() => done(el), 1600 + Math.min(i, 6) * 70);
          });
          batch = []; flush = 0;
        });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.01 });
      kids.forEach((_, host) => io.observe(host));
      // Anything a jump (anchor link, refresh mid-page) skips past is shown at once.
      addEventListener('pageshow', () => kids.forEach((list, host) => { if (host.getBoundingClientRect().bottom < 0) { io.unobserve(host); list.forEach(done); } }));
    }

    /* ── Section headings: wrap the content in an inline .nc-fill the CSS timeline can paint ── */
    if (reduce || !(window.CSS && CSS.supports('animation-timeline: view()'))) return;
    document.querySelectorAll('.chapter-heading h2, .decision-copy h2, .decisions-heading h2, .case-section-copy h2, .case-story h2')
      .forEach((h) => {
        // Headings that stick (the device morph copy) would stay half-filled for the whole track.
        if (h.querySelector('.nc-fill') || h.closest('.nc-morph')) return;
        const span = document.createElement('span');
        span.className = 'nc-fill';
        while (h.firstChild) span.append(h.firstChild);
        h.append(span);
        h.classList.add('nc-fill-host');
      });
  });
})();
