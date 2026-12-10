/* Count-up for "What the work adds up to", in step with next-c-units.css: chart k starts at k × 420 ms and its
   marks take 1.5 s, so the number climbs while its marks fill. Runs once, when resume.js adds .is-drawn. */
(() => {
  const host = document.querySelector("[data-units]");
  if (!host || !document.documentElement.classList.contains("motion")) return;
  const charts = [...host.querySelectorAll(".u-chart")];
  charts.forEach((c, k) => c.style.setProperty("--k", k));
  const nums = charts.map((c) => {
    const b = c.querySelector("figcaption b"), m = b.textContent.match(/^(\d+)(.*)$/);
    if (!m) return null;
    const to = Number(m[1]), suffix = m[2];
    b.textContent = `0${suffix}`;
    return { b, to, suffix };
  });
  const ease = (t) => 1 - Math.pow(1 - t, 3);
  const run = () => {
    const t0 = performance.now();
    const tick = (now) => {
      let busy = false;
      nums.forEach((n, k) => {
        if (!n) return;
        const t = Math.min(1, Math.max(0, (now - t0 - k * 420) / 1700));
        n.b.textContent = `${Math.round(n.to * ease(t))}${n.suffix}`;
        if (t < 1) busy = true;
      });
      if (busy) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  if (host.classList.contains("is-drawn")) return void run();
  new MutationObserver((_, o) => { if (host.classList.contains("is-drawn")) { o.disconnect(); run(); } })
    .observe(host, { attributes: true, attributeFilter: ["class"] });
})();
