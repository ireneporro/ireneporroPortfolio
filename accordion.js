/* Accordions on the home page ([data-accordion]).
   - One item open at a time; clicking the open item closes it.
   - data-anchor: keeps the clicked header still while panels above it collapse.
   - data-autoplay="ms": advances on its own while in view, pauses on hover/focus,
     and stops for good as soon as the visitor picks a step.
   Fires "accordion:change" on the root with { index } (-1 when all are closed). */
(() => {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  document.querySelectorAll("[data-accordion]").forEach((root) => {
    const items = [...root.querySelectorAll(":scope .hiw-item")];
    if (!items.length) return;
    const parts = items.map((item) => ({
      item,
      button: item.querySelector("[aria-controls]"),
      panel: item.querySelector('[role="region"]'),
    }));

    const current = () => items.findIndex((item) => item.classList.contains("is-open"));

    function setOpen(index) {
      parts.forEach(({ item, button, panel }, i) => {
        const open = i === index;
        item.classList.toggle("is-open", open);
        button.setAttribute("aria-expanded", String(open));
        panel.inert = !open;
      });
      root.dispatchEvent(new CustomEvent("accordion:change", { detail: { index } }));
    }

    /* Keep the clicked header where it is while the layout above it changes. */
    function holdInPlace(el, duration = 820) {
      if (!root.hasAttribute("data-anchor") || reduced) return;
      const start = performance.now();
      const top = el.getBoundingClientRect().top;
      const step = (now) => {
        const drift = el.getBoundingClientRect().top - top;
        if (Math.abs(drift) > 0.5) window.scrollBy({ top: drift, behavior: "instant" });
        if (now - start < duration) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }

    parts.forEach(({ button }, i) => {
      button.addEventListener("click", () => {
        stopAutoplay();
        holdInPlace(button);
        setOpen(current() === i ? -1 : i);
      });
    });

    /* ---------- Autoplay ---------- */
    const delay = Number(root.dataset.autoplay);
    let autoplay = Boolean(delay) && !reduced;
    function stopAutoplay() {
      if (!autoplay) return;
      autoplay = false;
      root.classList.remove("is-auto", "is-paused");
    }
    if (!autoplay) return;

    root.style.setProperty("--autoplay", `${delay}ms`);
    root.classList.add("is-auto", "is-paused");
    let inView = false;
    let hovered = false;
    const sync = () => {
      const focused = root.contains(document.activeElement) && document.activeElement !== document.body;
      root.classList.toggle("is-paused", !inView || hovered || focused || document.hidden);
    };
    new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; sync(); }, { rootMargin: "-25% 0px -25% 0px" }).observe(root);
    root.querySelector(".hiw-list")?.addEventListener("pointerenter", () => { hovered = true; sync(); });
    root.querySelector(".hiw-list")?.addEventListener("pointerleave", () => { hovered = false; sync(); });
    root.addEventListener("focusin", sync);
    root.addEventListener("focusout", () => requestAnimationFrame(sync));
    document.addEventListener("visibilitychange", sync);

    root.addEventListener("animationend", (event) => {
      if (!autoplay || event.animationName !== "hiw-progress") return;
      setOpen((current() + 1) % items.length);
    });
  });
})();

/* Work gallery ([data-gallery]): a horizontal photo accordion.
   Hovering a spine opens it (after a short pause, so sweeping the mouse across
   does not flicker), clicking or Enter opens it too, arrow keys move between
   projects. The info block below follows the open panel. */
(() => {
  document.querySelectorAll("[data-gallery]").forEach((root) => {
    const panels = [...root.querySelectorAll(".wg-panel")];
    const infos = [...root.querySelectorAll(".wg-info-item")];
    if (!panels.length) return;
    const tabs = panels.map((panel) => panel.querySelector(".wg-tab"));
    const links = panels.map((panel) => panel.querySelector(".wg-cover-link"));
    let current = Math.max(0, panels.findIndex((panel) => panel.classList.contains("is-open")));
    // The info block follows the height of the open project, so short ones
    // don't leave a gap before "Explore more work".
    const info = root.querySelector(".wg-info");
    const fitInfo = () => { if (info && infos[current]) info.style.height = `${infos[current].offsetHeight}px`; };

    function open(index, { focus = false } = {}) {
      if (index === current) return;
      fitInfo();
      current = index;
      panels.forEach((panel, i) => {
        const on = i === index;
        panel.classList.toggle("is-open", on);
        tabs[i].setAttribute("aria-selected", String(on));
        tabs[i].tabIndex = on ? 0 : -1;
        links[i].tabIndex = on ? 0 : -1;
        infos[i]?.classList.toggle("is-open", on);
        if (infos[i]) infos[i].inert = !on;
      });
      if (focus) tabs[index].focus();
      requestAnimationFrame(fitInfo);
    }
    fitInfo();
    addEventListener("resize", fitInfo);
    (document.fonts?.ready || Promise.resolve()).then(fitInfo);

    // Entrance: open the first panel only when the gallery scrolls into view.
    if (root.classList.contains("is-waiting")) {
      const arm = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        arm.disconnect();
        setTimeout(() => {
          root.classList.add("is-entering");
          root.classList.remove("is-waiting");
          requestAnimationFrame(fitInfo);
          setTimeout(() => root.classList.remove("is-entering"), 2000);
        }, 150);
      }, { threshold: 0.35 });
      arm.observe(root);
    }

    const hoverable = matchMedia("(hover: hover) and (pointer: fine)");
    let timer = 0;
    panels.forEach((panel, i) => {
      tabs[i].addEventListener("click", () => open(i));
      panel.addEventListener("pointerenter", () => {
        if (!hoverable.matches || matchMedia("(max-width: 760px)").matches) return;
        clearTimeout(timer);
        timer = setTimeout(() => open(i), 140);
      });
      panel.addEventListener("pointerleave", () => clearTimeout(timer));
      tabs[i].addEventListener("keydown", (event) => {
        const keys = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
        if (event.key in keys) {
          event.preventDefault();
          open((i + keys[event.key] + panels.length) % panels.length, { focus: true });
        } else if (event.key === "Home" || event.key === "End") {
          event.preventDefault();
          open(event.key === "Home" ? 0 : panels.length - 1, { focus: true });
        }
      });
    });
  });
})();

/* About: two tabs with a sliding pill, and numbers that count up once in view. */
(() => {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  document.querySelectorAll("[data-tabs]").forEach((root) => {
    const tabs = [...root.querySelectorAll('[role="tab"]')];
    const panels = tabs.map((tab) => document.getElementById(tab.getAttribute("aria-controls")));
    const pill = root.querySelector(".about-tab-pill");
    const movePill = () => {
      const tab = tabs.find((t) => t.getAttribute("aria-selected") === "true");
      if (!pill || !tab) return;
      pill.style.width = `${tab.offsetWidth}px`;
      pill.style.transform = `translateX(${tab.offsetLeft}px)`;
    };
    const select = (index, focus) => {
      tabs.forEach((tab, i) => {
        const on = i === index;
        tab.setAttribute("aria-selected", String(on));
        tab.tabIndex = on ? 0 : -1;
        panels[i].classList.toggle("is-open", on);
        panels[i].inert = !on;
      });
      if (focus) tabs[index].focus();
      movePill();
    };
    tabs.forEach((tab, i) => {
      tab.addEventListener("click", () => select(i));
      tab.addEventListener("keydown", (event) => {
        if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
        event.preventDefault();
        select((i + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length, true);
      });
    });
    movePill();
    (document.fonts?.ready || Promise.resolve()).then(movePill);
    addEventListener("resize", movePill);
  });

  document.querySelectorAll("[data-countup]").forEach((root) => {
    const numbers = [...root.querySelectorAll("[data-to]")];
    if (reduced) return;
    numbers.forEach((el) => { el.textContent = "0"; });
    const ease = (t) => 1 - Math.pow(1 - t, 4);
    new IntersectionObserver((entries, observer) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      numbers.forEach((el, i) => {
        const target = Number(el.dataset.to);
        const begin = performance.now() + 200 + i * 140;
        const tick = (now) => {
          const t = Math.max(0, Math.min((now - begin) / 1600, 1));
          el.textContent = String(Math.round(target * ease(t)));
          if (t < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
    }, { threshold: 0.5 }).observe(root);
  });
})();

/* Stamina bar: loads left to right while the seam crosses the viewport. */
(() => {
  const root = document.querySelector(".stamina");
  if (!root) return;
  const bar = root.querySelector(".stamina-bar");
  const set = (p) => {
    bar.style.setProperty("--stamina", p.toFixed(3));
    root.classList.toggle("is-full", p >= 0.995);
  };
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) { set(1); return; }
  let ticking = false;
  const update = () => {
    ticking = false;
    const box = root.getBoundingClientRect();
    const start = innerHeight * 0.9, end = innerHeight * 0.2; // top of the bar travels from 90% to 20% of the viewport
    set(1 - Math.max(0, Math.min(1, (box.top - end) / (start - end))));
  };
  addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  addEventListener("resize", update);
  update();
})();

/* IP-01 d-pad: left/right switch the About tabs. */
document.querySelectorAll("[data-dpad]").forEach((button) => {
  button.addEventListener("click", () => {
    const tabs = [...document.querySelectorAll('#about [role="tab"]')];
    const current = tabs.findIndex((tab) => tab.getAttribute("aria-selected") === "true");
    tabs[(current + Number(button.dataset.dpad) + tabs.length) % tabs.length]?.click();
  });
});

/* Contact: open the cat's head; the thoughts orbit around it in a ring with depth.
   Items behind the head pass under the cat (smaller, dimmer); the caption names
   the one passing in front. */
(() => {
  const mind = document.querySelector(".mind");
  const cat = mind?.querySelector(".mind-cat");
  if (!cat) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const items = [...mind.querySelectorAll(".mind-item")];
  const caption = mind.querySelector(".mind-caption-on b");
  let open = false, raf = 0, angle = -Math.PI / 2, spread = 0, start = 0, settleTimer = 0, front = -1;

  const layout = () => {
    const w = mind.clientWidth;
    const catW = cat.clientWidth;
    return { rx: Math.min(w * 0.44, catW * 1.3), ry: catW * 0.1, lift: catW * 0.3 };
  };
  let dims = layout();
  addEventListener("resize", () => { dims = layout(); if (!raf) place(); });

  function place() {
    const n = items.length;
    let best = -1, bestDepth = -2;
    items.forEach((item, i) => {
      const a = angle + (i / n) * Math.PI * 2;
      const depth = Math.sin(a); // 1 = in front of the head, -1 = behind it
      const x = Math.cos(a) * dims.rx * spread;
      const y = -dims.lift * spread + depth * dims.ry * spread;
      item.style.setProperty("--x", `${x.toFixed(1)}px`);
      item.style.setProperty("--y", `${y.toFixed(1)}px`);
      item.style.setProperty("--s", (0.2 + spread * (0.72 + depth * 0.22)).toFixed(3));
      item.style.setProperty("--o", (spread * (0.55 + depth * 0.45)).toFixed(3));
      item.style.zIndex = depth > 0 ? 3 : 1;
      if (depth > bestDepth) { bestDepth = depth; best = i; }
    });
    if (best !== front) {
      items[front]?.classList.remove("is-front");
      items[best]?.classList.add("is-front");
      front = best;
      if (caption) caption.textContent = items[best].dataset.label.replace("&amp;", "&");
    }
  }

  const ease = (t) => 1 - Math.pow(1 - t, 3);
  function frame(now) {
    const t = Math.min((now - start) / 900, 1);
    spread = open ? ease(t) : 1 - ease(t);
    if (!reduced) angle += open ? 0.0045 : 0.012;
    place();
    if ((open && inView) || t < 1) raf = requestAnimationFrame(frame);
    else { raf = 0; }
  }
  // Keep the orbit running only while the section is on screen.
  let inView = true;
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    if (inView && open && !raf && !reduced) raf = requestAnimationFrame(frame);
  }).observe(mind);

  cat.addEventListener("click", () => {
    open = !open;
    mind.classList.toggle("is-open", open);
    mind.classList.remove("is-settled");
    cat.setAttribute("aria-expanded", String(open));
    cat.setAttribute("aria-label", open ? "Close the cat’s head" : "Open the cat’s head to see what’s on my mind");
    clearTimeout(settleTimer);
    if (open) {
      mind.classList.remove("is-popping"); void mind.offsetWidth; mind.classList.add("is-popping");
      settleTimer = setTimeout(() => mind.classList.add("is-settled"), 950);
    }
    if (reduced) { spread = open ? 1 : 0; place(); return; }
    start = performance.now();
    if (!raf) raf = requestAnimationFrame(frame);
  });

  // The head leans a little toward the cursor.
  if (!reduced && matchMedia("(hover: hover)").matches) {
    mind.addEventListener("pointermove", (event) => {
      const box = cat.getBoundingClientRect();
      const tilt = Math.max(-1, Math.min(1, (event.clientX - (box.left + box.width / 2)) / box.width));
      cat.style.setProperty("--tilt", tilt.toFixed(2));
    });
    mind.addEventListener("pointerleave", () => cat.style.setProperty("--tilt", "0"));
  }
  place();
})();
