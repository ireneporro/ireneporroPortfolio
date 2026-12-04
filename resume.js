/* Resume interactions: name entrance, staggered reveals, count-up highlights,
   experience cards that open one at a time, and a timeline that fills on scroll. */
(() => {
  const html = document.documentElement;
  const motion = html.classList.contains("motion");

  /* ---------- Experience cards: one open at a time ---------- */
  const jobs = [...document.querySelectorAll(".rs-job")];
  const setOpen = (index) => {
    jobs.forEach((job, i) => {
      const open = i === index;
      job.classList.toggle("is-open", open);
      job.querySelector(".rs-job-head").setAttribute("aria-expanded", String(open));
      job.querySelector(".rs-job-panel").inert = !open;
    });
  };
  jobs.forEach((job, i) => {
    job.querySelector(".rs-job-head").addEventListener("click", () => {
      // Keep the clicked card where it is while the open one above collapses,
      // but let go the moment the visitor scrolls, so we never fight them.
      const head = job.querySelector(".rs-job-head");
      const before = head.getBoundingClientRect().top;
      setOpen(job.classList.contains("is-open") ? -1 : i);
      let stop = false;
      const release = () => { stop = true; };
      ["wheel", "touchstart", "keydown"].forEach((t) => addEventListener(t, release, { once: true, passive: true }));
      const start = performance.now();
      const hold = (now) => {
        if (stop) return;
        const drift = head.getBoundingClientRect().top - before;
        if (Math.abs(drift) > 0.5) window.scrollBy({ top: drift, behavior: "instant" });
        if (now - start < 800) requestAnimationFrame(hold);
        else ["wheel", "touchstart", "keydown"].forEach((t) => removeEventListener(t, release));
      };
      requestAnimationFrame(hold);
    });
  });

  if (!motion) return;

  /* ---------- Entrance ---------- */
  requestAnimationFrame(() => html.classList.add("rs-go"));
  const reveal = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-in");
      reveal.unobserve(entry.target);
    });
  }, { threshold: 0.12 });
  document.querySelectorAll(".rs-in").forEach((el, i) => {
    if (el.closest(".rs-top")) el.style.setProperty("--d", `${0.35 + i * 0.1}s`);
    if (el.parentElement?.classList.contains("rs-stats")) el.style.setProperty("--d", `${[...el.parentElement.children].indexOf(el) * 0.08}s`);
    reveal.observe(el);
  });
  jobs.forEach((job, i) => { job.style.setProperty("--d", `${i * 0.07}s`); reveal.observe(job); });

  /* ---------- Timeline fills as you scroll through it ---------- */
  const line = document.querySelector(".rs-timeline");
  let ticking = false;
  const update = () => {
    ticking = false;
    const box = line.getBoundingClientRect();
    const p = (innerHeight * 0.7 - box.top) / box.height;
    line.style.setProperty("--fill", Math.max(0, Math.min(1, p)).toFixed(3));
  };
  addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  update();
})();

/* ---------- "What the work adds up to": unit charts ----------
   One mark per real thing (tokens, components, students, companies); no dates.
   Marks fill in one by one when the section scrolls into view. */
(() => {
  const host = document.querySelector("[data-units]");
  if (!host) return;
  const building = '<svg viewBox="0 0 24 24"><path d="M4 21V5l8-3v19M12 21V9l8 3v9M2 21h20M7 8h2M7 12h2M7 16h2M15 14h2M15 17h2"/></svg>';
  host.querySelectorAll(".u-chart").forEach((chart) => {
    const n = Number(chart.dataset.count), kind = chart.dataset.kind, grid = chart.querySelector(".u-grid");
    grid.classList.add(`u-${kind}`);
    let html = "";
    for (let i = 0; i < n; i++) html += kind === "company" ? `<i style="--i:${i}">${building}</i>` : `<i style="--i:${i}"></i>`;
    grid.innerHTML = html;
    grid.style.setProperty("--n", n);
  });
  if (!document.documentElement.classList.contains("motion")) { host.classList.add("is-drawn"); return; }
  new IntersectionObserver((entries, obs) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    obs.disconnect();
    setTimeout(() => host.classList.add("is-drawn"), 250);
  }, { threshold: 0.35 }).observe(host);
})();
