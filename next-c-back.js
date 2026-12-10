/* next-c-back: on the resume, keep scrolling up at the very top to go back to the home (agent C).
   - Wheel / trackpad: upward delta collected while the page sits at the top (≈ 280 px). Scrolling down, or a
     pause longer than 900 ms, lets it go. The page has to have been at the top for a moment (320 ms) before it
     counts, so a scroll that merely reaches the top never triggers it, but a trackpad gesture that keeps going
     (momentum, no pause) does once that moment has passed.
   - Touch: a pull-down of ≈ 110 px starting at the top.
   - Ignored for the first 800 ms after the page shows (arrival bounce) and while a text field is focused.
     Keyboard (Home, PageUp, arrows) never triggers it.
   - Completes by opening index.html#from-resume (the home lands at its footer and plays the pull-back).
   Reduced motion: the indicator follows the gesture without easing and the navigation is immediate. */
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const URL = "./index.html#from-resume";
  const WHEEL = 280, PULL = 110, PAUSE = 900, SETTLE = 800, ARM = 320;

  const el = document.createElement("div");
  el.className = "nc-back"; el.setAttribute("aria-hidden", "true");
  el.innerHTML = '<svg viewBox="0 0 20 20"><circle class="nc-back__track" cx="10" cy="10" r="8"/><circle class="nc-back__fill" cx="10" cy="10" r="8"/></svg><span>Back to home ↑</span>';
  document.body.append(el);
  const label = el.querySelector("span");

  let shownAt = performance.now();
  let target = 0, shown = 0, raf = 0, pauseT = 0, going = false;
  // topSince: when the page last arrived at the very top. A scroll that just reached the top (momentum) doesn't
  // count; once the page has sat at the top for ARM ms, any upward wheel does, even mid trackpad gesture.
  let topSince = performance.now();
  const atTop = () => (document.scrollingElement || document.documentElement).scrollTop <= 0;
  const typing = () => { const a = document.activeElement; return !!a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)); };
  const settling = () => performance.now() - shownAt < SETTLE;

  const paint = () => { document.documentElement.style.setProperty("--nc-back", shown.toFixed(4)); };
  const frame = () => {
    shown += (target - shown) * (target > shown ? 0.22 : 0.12);
    if (Math.abs(target - shown) < 0.002) shown = target;
    paint();
    raf = shown !== target ? requestAnimationFrame(frame) : 0;
  };
  const set = (p) => {
    target = Math.max(0, Math.min(1, p));
    if (reduce) { shown = target; paint(); return; }
    if (!raf) raf = requestAnimationFrame(frame);
  };
  const release = () => { if (going) return; acc = 0; pull = 0; set(0); };

  function go() {
    if (going) return;
    going = true; clearTimeout(pauseT);
    set(1); el.classList.add("is-go"); label.textContent = "Going home ↑";
    setTimeout(() => { location.href = URL; }, reduce ? 0 : 280);
  }

  /* Wheel / trackpad */
  let acc = 0;
  addEventListener("wheel", (e) => {
    const now = performance.now();
    if (going) return;
    if (!atTop()) { if (acc) release(); return; }
    if (now - topSince < ARM) return;
    if (settling() || typing() || e.ctrlKey) return;
    const dy = e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? innerHeight : 1);
    if (dy > 0) { release(); return; }
    if (Math.abs(e.deltaX) > Math.abs(dy)) return;
    acc += -dy;
    set(acc / WHEEL);
    clearTimeout(pauseT); pauseT = setTimeout(release, PAUSE);
    if (acc >= WHEEL) go();
  }, { passive: true });
  // At the top already when the wheel first moves (after the settle time) counts as quiet.
  let wasTop = true;
  addEventListener("scroll", () => {
    const top = atTop();
    if (top && !wasTop) topSince = performance.now();
    if (!top && acc) release();
    wasTop = top;
  }, { passive: true });

  /* Touch: pull down from the top */
  let startY = null, pull = 0;
  addEventListener("touchstart", (e) => {
    startY = !going && e.touches.length === 1 && atTop() && !settling() && !typing() ? e.touches[0].clientY : null;
    pull = 0;
  }, { passive: true });
  addEventListener("touchmove", (e) => {
    if (startY === null || going) return;
    if (!atTop() && pull === 0) { startY = null; return; }
    pull = Math.max(0, e.touches[0].clientY - startY);
    set(pull / PULL);
  }, { passive: true });
  addEventListener("touchend", () => {
    if (startY === null) return;
    startY = null;
    if (pull >= PULL) go(); else release();
  }, { passive: true });
  addEventListener("touchcancel", () => { startY = null; release(); }, { passive: true });

  /* Coming back (bfcache) starts fresh. */
  addEventListener("pageshow", (e) => {
    if (!e.persisted) return;
    going = false; acc = 0; pull = 0; shownAt = topSince = performance.now();
    el.classList.remove("is-go"); label.textContent = "Back to home ↑";
    target = shown = 0; paint();
  });
})();
