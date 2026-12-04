// Meralis landing motion. The page is complete without this file; it only adds motion.
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Split text into words, keeping inline elements (em, span) around their words.
  const split = (root, wrap) => {
    let i = 0;
    const walk = (node) => [...node.childNodes].forEach((n) => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.append(part); return; }
          frag.append(wrap(part, i++));
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1) walk(n);
    });
    walk(root);
  };

  // Hero headline: each word rises out of a mask.
  const h1 = document.querySelector('[data-split]');
  if (h1) {
    h1.setAttribute('aria-label', h1.textContent.replace(/\s+/g, ' ').trim());
    split(h1, (word, i) => {
      const w = document.createElement('span'); w.className = 'w'; w.setAttribute('aria-hidden', 'true');
      const s = document.createElement('span'); s.textContent = word; s.style.setProperty('--wi', i);
      w.append(s); return w;
    });
  }
  const hero = document.querySelector('.h-hero');
  requestAnimationFrame(() => requestAnimationFrame(() => { h1 && h1.classList.add('is-in'); hero && hero.classList.add('is-in'); }));
  setTimeout(() => hero && hero.classList.add('is-settled'), reduce ? 0 : 4200);

  // Hero conversations: question, typing, answer; hold; fade; next. Starts after the entrance.
  const convo = document.querySelector('[data-convo]');
  if (convo && !reduce) {
    const tick = '<span class="h-tick"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></span>';
    const talks = [
      { q: 'When do I get paid?', a: 'Friday, Dec 12 · <b>$1,842.60</b>' },
      { q: 'Can I take Dec 18 off?', a: tick + 'Approved by HR', violet: true },
      { q: "Where's my W-2?", a: 'Your 2025 W-2 is ready · <b>PDF</b>' },
      { q: 'Did my overtime go through?', a: '<b>4 h overtime</b> on this check' },
    ];
    const qEl = convo.querySelector('[data-q]'), aEl = convo.querySelector('[data-a]');
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const set = (...cls) => { convo.className = 'h-convo ' + cls.join(' '); };
    (async () => {
      await wait(1000);
      for (let i = 0; ; i = (i + 1) % talks.length) {
        const t = talks[i];
        qEl.textContent = t.q; aEl.innerHTML = t.a;
        const v = t.violet ? 'is-violet' : '';
        set(v); await wait(80);
        set(v, 'is-q'); await wait(600);
        set(v, 'is-q', 'is-typing'); await wait(800);
        set(v, 'is-q', 'is-a'); await wait(2300);
        set(v, 'is-q', 'is-a', 'is-out'); await wait(450);
      }
    })();
  }

  // Hero depth: layers follow the mouse a little, each by its own depth.
  const stage = document.querySelector('.h-hero__stage');
  if (stage && !reduce && matchMedia('(hover: hover)').matches) {
    stage.querySelectorAll('[data-depth]').forEach((l) => l.style.setProperty('--depth', l.dataset.depth));
    const heroEl = document.querySelector('.h-hero');
    heroEl.addEventListener('pointermove', (e) => {
      const r = heroEl.getBoundingClientRect();
      stage.style.setProperty('--mx', ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
      stage.style.setProperty('--my', ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
    });
    heroEl.addEventListener('pointerleave', () => { stage.style.setProperty('--mx', 0); stage.style.setProperty('--my', 0); });
  }

  // Pause the endless animations (dots, ticker) while they are off-screen.
  const offscreen = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('is-offscreen', !e.isIntersecting)));
  document.querySelectorAll('.h-hero, .h-ticker').forEach((el) => offscreen.observe(el));

  // Manifesto: words light up as the paragraph scrolls through the viewport.
  const man = document.querySelector('[data-words]');
  if (man) {
    split(man, (word) => { const s = document.createElement('span'); s.className = 'w'; s.textContent = word; return s; });
    const words = [...man.querySelectorAll('.w')];
    const sec = document.querySelector('[data-manifesto]');
    const light = () => {
      // progress through the pinned section: 0 when it reaches the top, 1 when it is about to leave.
      // Words finish lighting at 80%, so the full sentence holds for a moment before the page moves on.
      const r = sec.getBoundingClientRect();
      const span = Math.max(1, r.height - innerHeight);
      const p = reduce ? 1 : Math.min(1, Math.max(0, (-r.top + innerHeight * 0.15) / (span * 0.8)));
      const n = Math.round(p * words.length);
      words.forEach((w, i) => w.classList.toggle('is-lit', i < n));
    };
    light(); addEventListener('scroll', () => requestAnimationFrame(light), { passive: true });
  }

  // Hours bars: stagger index.
  document.querySelectorAll('.h-ui--bars span').forEach((s, i) => s.style.setProperty('--i', i));

  // How it connects: the question is typed and arrives, a cursor clicks Approve, the answer comes back.
  // Replays every time the thread scrolls back into view.
  const thread = document.querySelector('[data-thread]');
  if (thread) {
    const msgs = [...thread.querySelectorAll('.h-thread__msg')];
    const btn = thread.querySelector('.h-thread__btn'), cursor = thread.querySelector('.h-cursor');
    let timers = [];
    const at = (ms, fn) => timers.push(setTimeout(fn, ms));
    const reset = () => {
      timers.forEach(clearTimeout); timers = [];
      msgs.forEach((m) => m.classList.remove('is-on', 'is-typing', 'is-sent'));
      btn.classList.remove('is-pressed', 'is-approved'); cursor.classList.remove('is-on', 'is-click');
      cursor.style.transform = '';
    };
    const finalState = () => { msgs.forEach((m) => m.classList.add('is-on', 'is-sent')); btn.classList.add('is-approved'); };
    const play = () => {
      reset();
      if (reduce) { finalState(); return; }
      const [ask, hr, reply] = msgs;
      at(100, () => ask.classList.add('is-on', 'is-typing'));
      at(850, () => { ask.classList.remove('is-typing'); ask.classList.add('is-sent'); });
      at(1400, () => hr.classList.add('is-on', 'is-sent'));
      at(1800, () => {   // cursor enters from the bottom right and glides to the button
        const t = thread.getBoundingClientRect(), b = btn.getBoundingClientRect();
        cursor.style.transform = `translate(${t.width - 30}px, ${t.height}px)`;
        cursor.classList.add('is-on');
        requestAnimationFrame(() => requestAnimationFrame(() => {
          cursor.style.transform = `translate(${b.left - t.left + b.width * 0.55}px, ${b.top - t.top + b.height * 0.55}px)`;
        }));
      });
      at(2550, () => { cursor.classList.add('is-click'); btn.classList.add('is-pressed'); });
      at(2750, () => { btn.classList.remove('is-pressed'); btn.classList.add('is-approved'); cursor.classList.remove('is-click'); });
      at(3200, () => cursor.classList.remove('is-on'));
      at(3300, () => reply.classList.add('is-on', 'is-typing'));
      at(4050, () => { reply.classList.remove('is-typing'); reply.classList.add('is-sent'); });
    };
    new IntersectionObserver(([e]) => { if (e.isIntersecting) play(); else if (!reduce) reset(); }, { threshold: 0.45 }).observe(thread);
  }

  // HR browser: slight scroll parallax (rises and straightens as it comes in).
  const br = document.querySelector('[data-parallax]');
  if (br && !reduce) {
    const move = () => {
      const r = br.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (innerHeight - r.top) / (innerHeight * 0.9)));
      br.style.transform = `perspective(1600px) translateY(${(1 - p) * 80}px) rotateX(${(1 - p) * 10}deg) scale(${0.94 + p * 0.06})`;
    };
    move(); addEventListener('scroll', () => requestAnimationFrame(move), { passive: true });
  }

  // Smooth scroll (Lenis), skipped with reduced motion.
  let lenis = null;
  if (!reduce && window.Lenis) {
    lenis = new Lenis({ lerp: 0.1 });
    const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
  }

  // In-page links: glide to the section instead of jumping.
  if (lenis) {
    document.querySelectorAll('a[href^="#"]:not(.skip)').forEach((a) => a.addEventListener('click', (e) => {
      const target = a.hash.length > 1 && document.getElementById(a.hash.slice(1));
      if (!target) return;
      e.preventDefault();
      lenis.scrollTo(target, { offset: -96, duration: 1.1 });
      history.replaceState(null, '', a.hash);
    }));
  }

})();
