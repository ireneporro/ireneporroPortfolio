/* More work: staggered reveal and a filter that animates cards to their new places (FLIP). */
(() => {
  const motion = document.documentElement.classList.contains("motion");
  const grid = document.querySelector(".mw-grid");
  const cards = [...grid.querySelectorAll(".mw-card")];
  const buttons = [...document.querySelectorAll(".mw-filter button")];

  // Reveal on scroll
  if (motion) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); } });
    }, { threshold: 0.12 });
    cards.forEach((c, i) => { c.style.setProperty("--d", `${(i % 2) * 0.08}s`); io.observe(c); });
  }

  const matches = (card, f) => f === "all" || card.dataset.cats.split(" ").includes(f);

  function apply(filter) {
    buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.filter === filter)));
    // The featured card only spans both columns in the full view.
    const wideOk = filter === "all";
    if (!motion) {
      cards.forEach((c) => { c.hidden = !matches(c, filter); c.classList.toggle("is-wide", wideOk && c.dataset.wide === "1"); c.classList.add("is-in"); });
      return;
    }
    // First: where everything is now
    const first = new Map(cards.filter((c) => !c.hidden).map((c) => [c, c.getBoundingClientRect()]));
    const leaving = cards.filter((c) => !c.hidden && !matches(c, filter));
    leaving.forEach((c) => c.classList.add("is-leaving"));
    setTimeout(() => {
      leaving.forEach((c) => { c.hidden = true; c.classList.remove("is-leaving"); });
      cards.forEach((c) => {
        if (matches(c, filter)) c.hidden = false;
        c.classList.toggle("is-wide", wideOk && c.dataset.wide === "1");
      });
      // Last + Invert + Play
      cards.filter((c) => !c.hidden).forEach((c) => {
        c.classList.add("is-in");
        const last = c.getBoundingClientRect();
        const was = first.get(c);
        if (was) {
          const dx = was.left - last.left, dy = was.top - last.top;
          c.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration: 650, easing: "cubic-bezier(.16,1,.3,1)" });
        } else {
          c.animate([{ opacity: 0, transform: "scale(.96) translateY(14px)" }, { opacity: 1, transform: "none" }], { duration: 550, easing: "cubic-bezier(.16,1,.3,1)" });
        }
      });
    }, leaving.length ? 220 : 0);
  }

  cards.forEach((c) => { if (c.classList.contains("is-wide")) c.dataset.wide = "1"; });
  buttons.forEach((b) => b.addEventListener("click", () => apply(b.dataset.filter)));
})();
