/* Relay public website (portfolio recreation): motion and interactions. The page is complete without this file. */
(() => {
  const root = document.documentElement, body = document.body;
  root.classList.add('js');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const desktop = matchMedia('(min-width: 1024px)');
  const wait = (ms) => new Promise((r) => setTimeout(r, reduce ? 0 : ms));
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('is-ready')));

  /* Header: solid once the page scrolls */
  const top = document.getElementById('top');
  // The header capsule narrows and lowers over the first 240px of scroll (--hs from 0 to 1).
  const onScroll = () => {
    top.classList.toggle('is-scrolled', scrollY > 8);
    top.style.setProperty('--hs', reduce ? (scrollY > 8 ? 1 : 0) : Math.min(1, Math.max(0, scrollY / 240)).toFixed(3));
  };
  onScroll(); addEventListener('scroll', onScroll, { passive: true });

  /* Drawer */
  const opener = document.querySelector('[data-open-drawer]'), drawer = document.getElementById('drawer');
  const setDrawer = (open, focusBack = true) => {
    body.classList.toggle('drawer-open', open);
    opener.setAttribute('aria-expanded', String(open));
    if (open) drawer.querySelector('a, button').focus(); else if (focusBack) opener.focus();
  };
  opener.addEventListener('click', () => setDrawer(true));
  document.querySelectorAll('[data-close-drawer]').forEach((el) => el.addEventListener('click', () => setDrawer(false)));
  drawer.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setDrawer(false, false)));
  addEventListener('keydown', (e) => {
    if (!body.classList.contains('drawer-open')) return;
    if (e.key === 'Escape') setDrawer(false);
    if (e.key === 'Tab') {
      const f = [...drawer.querySelectorAll('a, button')];
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f.at(-1).focus(); }
      else if (!e.shiftKey && document.activeElement === f.at(-1)) { e.preventDefault(); f[0].focus(); }
    }
  });
  desktop.addEventListener('change', (e) => { if (e.matches && body.classList.contains('drawer-open')) setDrawer(false, false); });

  /* Reveal on scroll */
  document.querySelectorAll('[data-stagger]').forEach((list) => [...list.children].forEach((el, i) => el.style.setProperty('--i', i)));
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add('is-in');
    if (e.target.hasAttribute('data-matrix')) setRole('admin', true);
    io.unobserve(e.target);
  }), { threshold: 0.18, rootMargin: '0px 0px -6% 0px' });
  document.querySelectorAll('[data-reveal], [data-stagger], [data-matrix], [data-phones]').forEach((el) => io.observe(el));

  /* Split text into words, keeping inline elements (span, br) around them. */
  const split = (el, wrap) => {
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
    walk(el);
  };

  /* Hero headline: each word rises out of a mask. */
  const h1 = document.querySelector('[data-split]');
  if (h1) {
    h1.setAttribute('aria-label', h1.textContent.replace(/\s+/g, ' ').trim());
    split(h1, (word, i) => {
      const w = document.createElement('span'); w.className = 'w'; w.setAttribute('aria-hidden', 'true');
      const s = document.createElement('span'); s.textContent = word; s.style.setProperty('--wi', i);
      w.append(s); return w;
    });
  }

  /* Hero depth: the order card and the browser follow the mouse a little, each by its own depth. */
  const hero = document.querySelector('.hero');
  if (hero && !reduce && matchMedia('(hover: hover)').matches) {
    hero.querySelectorAll('[data-depth]').forEach((l) => l.style.setProperty('--depth', l.dataset.depth));
    hero.addEventListener('pointermove', (e) => {
      const r = hero.getBoundingClientRect();
      hero.style.setProperty('--mx', ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
      hero.style.setProperty('--my', ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
    });
    hero.addEventListener('pointerleave', () => { hero.style.setProperty('--mx', 0); hero.style.setProperty('--my', 0); });
  }

  /* Browsers: rise and straighten as they scroll in. */
  const tilts = [...document.querySelectorAll('[data-tilt]')];
  if (tilts.length && !reduce) {
    let ticking = false;
    const tilt = () => {
      tilts.forEach((el) => {
        const r = el.getBoundingClientRect();
        if (!r.height) return;
        const p = Math.min(1, Math.max(0, (innerHeight - r.top) / (innerHeight * 0.85)));
        el.style.transform = `perspective(1600px) translateY(${((1 - p) * 60).toFixed(1)}px) rotateX(${((1 - p) * 12).toFixed(2)}deg) scale(${(0.94 + p * 0.06).toFixed(3)})`;
      });
      ticking = false;
    };
    tilt();
    addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(tilt); } }, { passive: true });
    addEventListener('resize', tilt);
    document.addEventListener('click', (e) => { if (e.target.closest('[role="tab"]')) requestAnimationFrame(tilt); });
  }

  /* Sign-in backdrops (request panel, closing): load the city photo when near, pause its drift off-screen. */
  document.querySelectorAll('[data-world]').forEach((el) => {
    new IntersectionObserver(([e], obs) => { if (e.isIntersecting) { el.classList.add('is-near'); obs.disconnect(); } }, { rootMargin: '800px 0px' }).observe(el);
    new IntersectionObserver(([e]) => el.classList.toggle('is-offscreen', !e.isIntersecting)).observe(el);
  });

  /* Ticker: a second copy makes the loop seamless; it pauses off-screen. */
  const ticker = document.querySelector('.ticker');
  if (ticker && !reduce) {
    const list = ticker.querySelector('.ticker__list');
    ticker.querySelector('.ticker__track').append(list.cloneNode(true));
    new IntersectionObserver(([e]) => ticker.classList.toggle('is-offscreen', !e.isIntersecting)).observe(ticker);
  }

  /* Stagger indexes for the order board rows. */
  document.querySelectorAll('.layer').forEach((layer) => layer.querySelectorAll('li, .kv > div').forEach((c, k) => c.style.setProperty('--k', k)));

  /* Hero order board: branches pledge, seats fill, the order turns Filled. Loops while visible. */
  const board = document.querySelector('[data-board]');
  if (board && !reduce) {
    const seats = [...board.querySelectorAll('[data-seats] li')], pledges = [...board.querySelectorAll('[data-pledge]')];
    const status = board.querySelector('[data-board-status]'), count = board.querySelector('[data-board-count]'), bar = board.querySelector('[data-board-bar]');
    const toast = document.querySelector('[data-toast]');
    let visible = true, running = false;
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !running) loop(); }).observe(board);
    const setStatus = (cls, text) => { status.className = 'status ' + cls; status.textContent = text; };
    const setCount = (n) => { count.textContent = n; bar.style.setProperty('--fill', (n / seats.length * 100) + '%'); };
    const reset = () => {
      seats.forEach((s) => s.classList.add('is-empty'));
      pledges.forEach((p) => { p.classList.add('is-wait'); p.classList.remove('is-now'); });
      setStatus('', 'Processing order'); setCount(0);
      toast && toast.classList.remove('is-on');
    };
    async function loop() {
      running = true;
      while (visible) {
        reset();
        await wait(1600);
        setStatus('status--filling', 'Filling order');
        await wait(400);
        // One steady stream: every seat fills at the same pace, and each branch lights up
        // with its first worker (no pauses between branches).
        let n = 0;
        for (const [i, p] of pledges.entries()) {
          if (i > 0) pledges[i - 1].classList.remove('is-now');
          p.classList.remove('is-wait'); p.classList.add('is-now');
          for (const s of seats.filter((s) => s.classList.contains('b' + (i + 1)))) {
            s.classList.remove('is-empty'); setCount(++n); await wait(220);
          }
        }
        await wait(300);
        pledges[pledges.length - 1].classList.remove('is-now');
        setStatus('status--filled', 'Filled');
        await wait(600);
        toast && toast.classList.add('is-on');
        await wait(4800);
        toast && toast.classList.remove('is-on');
        await wait(900);
      }
      running = false;
    }
  }

  /* How it works: the order board follows the step in view (desktop) or plays by itself (phone and tablet). */
  const fboard = document.querySelector('[data-fboard]');
  if (fboard) {
    const steps = [...document.querySelectorAll('[data-fstep]')];
    const status = fboard.querySelector('[data-fboard-status]');
    const STATUS = { 1: ['', 'Submitting order'], 2: ['', 'Processing order'], 3: ['', 'Confirming order'], 4: ['status--filling', 'Filling order'], 5: ['status--filled', 'Filled'] };
    const go = (n) => {
      fboard.dataset.step = n;
      fboard.querySelectorAll('[data-layer]').forEach((l) => l.classList.toggle('is-active', +l.dataset.layer === n));
      steps.forEach((s) => s.classList.toggle('is-on', +s.dataset.fstep === n));
      status.className = 'status ' + STATUS[n][0]; status.textContent = STATUS[n][1];
    };
    go(1);
    let auto = null, touched = false;
    const stopAuto = () => { clearInterval(auto); auto = null; };
    steps.forEach((s) => s.querySelector('button').addEventListener('click', () => { touched = true; stopAuto(); go(+s.dataset.fstep); }));
    const stepIO = new IntersectionObserver((entries) => {
      if (!desktop.matches) return;
      entries.forEach((e) => { if (e.isIntersecting) go(+e.target.dataset.fstep); });
    }, { rootMargin: '-45% 0px -45% 0px' });
    steps.forEach((s) => stepIO.observe(s));
    const autoIO = new IntersectionObserver(([e]) => {
      if (desktop.matches || touched || reduce) return;
      if (e.isIntersecting && !auto) { auto = setInterval(() => go(+fboard.dataset.step % 5 + 1), 2600); }
      else if (!e.isIntersecting) stopAuto();
    }, { threshold: 0.5 });
    autoIO.observe(fboard);
  }

  /* Worker request: the worker asks (typing, sent), a cursor clicks Approve, the answer comes back.
     Replays every time it scrolls back into view. */
  const thread = document.querySelector('[data-thread]');
  if (thread) {
    const [ask, review, answer] = [...thread.children];
    const chip = ask.querySelector('.req__chip'), btn = review.querySelector('[data-approve]'), cursor = review.querySelector('.cursor');
    let timers = [];
    const at = (ms, fn) => timers.push(setTimeout(fn, ms));
    const reset = () => {
      timers.forEach(clearTimeout); timers = [];
      [ask, review, answer].forEach((li) => li.classList.remove('is-on'));
      thread.classList.remove('is-done'); chip.classList.remove('is-typing', 'is-sent');
      btn.classList.remove('is-pressed', 'is-approved'); cursor.classList.remove('is-on', 'is-click'); cursor.style.transform = '';
    };
    const finalState = () => {
      [ask, review, answer].forEach((li) => li.classList.add('is-on'));
      chip.classList.add('is-sent'); btn.classList.add('is-approved'); thread.classList.add('is-done');
    };
    const play = () => {
      reset();
      if (reduce) { finalState(); return; }
      at(150, () => { ask.classList.add('is-on'); chip.classList.add('is-typing'); });
      at(1100, () => { chip.classList.remove('is-typing'); chip.classList.add('is-sent'); });
      at(1600, () => review.classList.add('is-on'));
      at(1900, () => {   // the cursor enters from the bottom right and glides to Approve
        const r = review.getBoundingClientRect(), b = btn.getBoundingClientRect();
        cursor.style.transition = 'none';
        cursor.style.transform = `translate(${r.width - 20}px, ${r.height + 10}px)`;
        cursor.classList.add('is-on');
        requestAnimationFrame(() => requestAnimationFrame(() => {
          cursor.style.transition = '';
          cursor.style.transform = `translate(${b.left - r.left + b.width * 0.5}px, ${b.top - r.top + b.height * 0.5}px)`;
        }));
      });
      at(2800, () => { cursor.classList.add('is-click'); btn.classList.add('is-pressed'); });
      at(3000, () => { btn.classList.remove('is-pressed'); btn.classList.add('is-approved'); cursor.classList.remove('is-click'); });
      at(3500, () => cursor.classList.remove('is-on'));
      at(3600, () => answer.classList.add('is-on'));
      at(4100, () => thread.classList.add('is-done'));
    };
    new IntersectionObserver(([e]) => { if (e.isIntersecting) play(); else if (!reduce) reset(); }, { threshold: 0.45 }).observe(thread);
  }

  /* Closing: "filled." types itself, holds, erases and types again, while it's on screen. */
  const typed = document.querySelector('[data-type]');
  if (typed && !reduce) {
    const word = typed.textContent;
    typed.setAttribute('aria-label', word);
    typed.textContent = '';
    const chars = [...word].map((ch) => {
      const s = document.createElement('span'); s.className = 'ch'; s.textContent = ch; s.setAttribute('aria-hidden', 'true');
      typed.append(s); return s;
    });
    const caret = document.createElement('span'); caret.className = 'caret'; caret.setAttribute('aria-hidden', 'true');
    typed.prepend(caret);
    let onScreen = false, running = false;
    const pause = (ms) => new Promise((r) => setTimeout(r, ms));
    const cycle = async () => {
      running = true; caret.classList.add('is-on');
      while (onScreen) {
        await pause(600);
        caret.classList.add('is-typing');
        for (const c of chars) { c.classList.add('is-typed'); c.after(caret); await pause(150); }
        caret.classList.remove('is-typing');
        await pause(2800);
        caret.classList.add('is-typing');
        for (const c of [...chars].reverse()) { c.classList.remove('is-typed'); c.before(caret); await pause(80); }
        caret.classList.remove('is-typing');
      }
      running = false;
    };
    new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; if (onScreen && !running) cycle(); }, { threshold: 0.4 }).observe(typed);
  }

  /* Platform tabs */
  const tabs = [...document.querySelectorAll('[role="tab"]')];
  const select = (tab, focus) => {
    tabs.forEach((t) => {
      const on = t === tab, panel = document.getElementById(t.getAttribute('aria-controls'));
      t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; panel.hidden = !on;
      panel.classList.toggle('is-enter', on);
    });
    if (focus) tab.focus();
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(t));
    t.addEventListener('keydown', (e) => {
      const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (k) { e.preventDefault(); select(tabs[(i + k + tabs.length) % tabs.length], true); }
      if (e.key === 'Home') { e.preventDefault(); select(tabs[0], true); }
      if (e.key === 'End') { e.preventDefault(); select(tabs.at(-1), true); }
    });
  });

  /* Roles and permissions: example roles switch the matrix on and off. Order: per row, View Create Edit Delete. */
  const ROLES = {
    admin:     ['1', '1111', '1111', '11', '1111', '1111'],
    recruiter: ['1', '1110', '1110', '10', '1000', '0000'],
    branch:    ['1', '1010', '1111', '11', '1100', '1110'],
  };
  const matrix = document.querySelector('[data-matrix]');
  function setRole(role, animate) {
    if (!matrix) return;
    matrix.querySelectorAll('[data-role]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.role === role)));
    const rows = [...matrix.querySelectorAll('tbody tr')];
    let on = 0, k = 0;
    rows.forEach((tr, r) => {
      const bits = ROLES[role][r].split('');
      [...tr.querySelectorAll('.ck')].forEach((ck, c) => {
        const yes = bits[c] === '1'; if (yes) on++;
        ck.setAttribute('aria-label', yes ? 'Allowed' : 'Not allowed');
        const apply = () => ck.classList.toggle('is-off', !yes);
        if (animate && !reduce) setTimeout(apply, 30 * k++); else apply();
      });
    });
    matrix.querySelector('[data-matrix-count]').textContent = on;
  }
  if (matrix) {
    matrix.querySelectorAll('.ck').forEach((ck) => ck.classList.add('is-off'));
    matrix.querySelector('[data-matrix-count]').textContent = '0';
    const roleBtns = [...matrix.querySelectorAll('[data-role]')];
    roleBtns.forEach((b, i) => {
      b.addEventListener('click', () => setRole(b.dataset.role, true));
      b.addEventListener('keydown', (e) => {
        const k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (!k) return; e.preventDefault();
        const n = roleBtns[(i + k + roleBtns.length) % roleBtns.length]; n.focus(); setRole(n.dataset.role, true);
      });
    });
  }

  /* EULA: "On this page" marks the section in view; collapsed on phones and tablets */
  const toc = document.querySelector('[data-toc]');
  if (toc) {
    if (!desktop.matches) toc.open = false;
    toc.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => { if (!desktop.matches) toc.open = false; }));
    const links = new Map([...toc.querySelectorAll('a')].map((a) => [a.hash.slice(1), a]));
    const secIO = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      links.forEach((a) => a.removeAttribute('aria-current'));
      links.get(e.target.id)?.setAttribute('aria-current', 'true');
    }), { rootMargin: '-30% 0px -60% 0px' });
    document.querySelectorAll('.legal__sec[id]').forEach((s) => secIO.observe(s));
  }
  /* FAQ: open and close with a smooth height change (every browser). */
  document.querySelectorAll('.faq__list details').forEach((d) => {
    const summary = d.querySelector('summary');
    let anim = null;
    summary.addEventListener('click', (e) => {
      if (reduce) return;
      e.preventDefault();
      if (anim) anim.cancel();
      const from = d.offsetHeight, opening = !d.open;
      if (opening) d.open = true;
      const to = opening ? d.scrollHeight : summary.offsetHeight + 1;
      d.style.overflow = 'hidden';
      anim = d.animate({ height: [from + 'px', to + 'px'] }, { duration: opening ? 420 : 320, easing: 'cubic-bezier(.16, 1, .3, 1)' });
      anim.onfinish = () => { if (!opening) d.open = false; d.style.overflow = ''; anim = null; };
    });
  });
})();
