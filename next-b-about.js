/* About (agent B): "At work / Off the clock" as an elastic segmented toggle.
   The pill is two round caps and a middle bar scaled between them; its leading edge springs fast,
   the trailing edge follows with overshoot, so it stretches on the way and squashes on arrival.
   The console d-pad (accordion.js) clicks these tabs, so it keeps working. */
(() => {
  const root = document.querySelector("[data-nb-tabs]");
  if (!root) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const seg = root.querySelector(".nb-seg");
  const tabs = [...seg.querySelectorAll('[role="tab"]')];
  const panels = tabs.map((t) => document.getElementById(t.getAttribute("aria-controls")));
  const pill = seg.querySelector(".nb-seg__pill");
  const [capL, mid, capR] = pill.children;
  document.documentElement.classList.add("nb-seg-on");

  class Spring {
    constructor(value, { stiffness = 300, damping = 26, precision = 0.05 } = {}) { Object.assign(this, { value, target: value, velocity: 0, stiffness, damping, precision }); }
    set(o) { Object.assign(this, o); return this; }
    step(dt) {
      if (reduce) { this.value = this.target; this.velocity = 0; return true; }
      let n = Math.max(1, Math.ceil(dt * 240)); const h = dt / n;
      while (n--) { this.velocity += (-this.stiffness * (this.value - this.target) - this.damping * this.velocity) * h; this.value += this.velocity * h; }
      const rest = Math.abs(this.velocity) < this.precision * 10 && Math.abs(this.value - this.target) < this.precision;
      if (rest) { this.value = this.target; this.velocity = 0; }
      return rest;
    }
  }
  const LEAD = { stiffness: 700, damping: 46 }, TAIL = { stiffness: 240, damping: 22 };
  const L = new Spring(0), R = new Spring(0);
  let lead = "R", index = Math.max(0, tabs.findIndex((t) => t.getAttribute("aria-selected") === "true"));
  const edges = (i) => [tabs[i].offsetLeft, tabs[i].offsetLeft + tabs[i].offsetWidth];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  let raf = 0, last = 0;
  function render() {
    const capW = 40, inset = 12;
    const target = Math.max(1, R.target - L.target);
    const w = Math.max(target * 0.85, R.value - L.value);
    const left = lead === "R" ? R.value - w : L.value, right = left + w;
    const sy = clamp(1 - (w / target - 1) * 0.14, 0.88, 1.05);
    pill.style.transform = `scaleY(${sy.toFixed(4)})`;
    capL.style.transform = `translateX(${left.toFixed(2)}px)`;
    capR.style.transform = `translateX(${(right - capW).toFixed(2)}px)`;
    mid.style.transform = `translateX(${(left + inset).toFixed(2)}px) scaleX(${Math.max(0, (w - 2 * inset) / 100).toFixed(4)})`;
  }
  function frame(now) {
    const dt = Math.min((now - last) / 1000, 1 / 30); last = now; raf = 0;
    const rest = L.step(dt) & R.step(dt);
    render();
    if (!rest && !document.hidden) raf = requestAnimationFrame(frame);
  }
  const wake = () => { if (raf) return; last = performance.now(); raf = requestAnimationFrame(frame); };
  const snap = () => { [L.value, R.value] = edges(index); [L.target, R.target] = [L.value, R.value]; L.velocity = R.velocity = 0; render(); };

  function select(i, focus) {
    if (i === index) { if (focus) tabs[i].focus(); return; }
    const right = i > index;
    lead = right ? "R" : "L";
    index = i;
    tabs.forEach((t, k) => {
      const on = k === i;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
      panels[k].classList.toggle("is-open", on);
      panels[k].inert = !on;
    });
    if (focus) tabs[i].focus();
    (right ? R : L).set(LEAD); (right ? L : R).set(TAIL);
    [L.target, R.target] = edges(i);
    wake();
  }
  tabs.forEach((t, i) => {
    t.addEventListener("click", () => select(i, false));
    t.addEventListener("keydown", (e) => {
      const n = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (n === undefined) return;
      e.preventDefault();
      select((n + tabs.length) % tabs.length, true);
    });
  });
  addEventListener("resize", snap);
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(snap);
  new ResizeObserver(snap).observe(seg);
  snap();
})();

/* The console is switched on before it scrolls in: its content fades up as it enters, so the screen is never
   an empty black slab (on desktop the companion card is flying into the player-card slot at that moment). */
(() => {
  const device = document.querySelector(".about-console .ac-device");
  if (!device || matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
  const io = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    device.classList.add("visible");
    device.querySelectorAll(".reveal").forEach((el) => el.classList.add("visible"));
    io.disconnect();
  }, { rootMargin: "0px 0px 60% 0px" });
  io.observe(device);
})();
