/* Idle governor for the home page's ambient animations (aurora, sphere, portal swirl, eye, globe, tiles,
   black hole, floating card). It wraps requestAnimationFrame once, before any other script runs:
   - while the visitor is active, frames run as usual;
   - after SLOW ms without input, every loop drops to ~30 fps (slow drifts look the same, half the GPU work);
   - after SLEEP ms without input, frames are parked, so a tab left open stops using the GPU at all.
   Any scroll, pointer, key or touch input brings every parked loop back on the next frame.
   Loops already stop on their own when their section leaves the screen or the tab is hidden. */
(() => {
  const nativeRaf = window.requestAnimationFrame.bind(window);
  const nativeCaf = window.cancelAnimationFrame.bind(window);
  const SLOW = 8000, SLEEP = 60000;
  let lastInput = performance.now() + 4000; // grace for the intro
  let seq = 0;
  const jobs = new Map();
  const start = (id, j, cb) => { j.parked = false; j.nid = nativeRaf((t) => { jobs.delete(id); cb(t); }); };
  window.requestAnimationFrame = (cb) => {
    const id = ++seq, j = { cb, nid: 0, parked: false };
    jobs.set(id, j);
    const idle = performance.now() - lastInput;
    if (idle > SLEEP) j.parked = true;
    else if (idle > SLOW) j.nid = nativeRaf(() => { if (jobs.get(id) === j) start(id, j, cb); });
    else start(id, j, cb);
    return id;
  };
  window.cancelAnimationFrame = (id) => {
    const j = jobs.get(id);
    if (!j) return;
    jobs.delete(id);
    if (j.nid) nativeCaf(j.nid);
  };
  const onInput = () => {
    lastInput = performance.now();
    for (const [id, j] of jobs) if (j.parked) start(id, j, j.cb);
  };
  ["scroll", "wheel", "pointermove", "pointerdown", "keydown", "touchstart", "resize"].forEach((ev) => addEventListener(ev, onInput, { passive: true, capture: true }));
  document.addEventListener("visibilitychange", () => { if (!document.hidden) onInput(); });
})();
