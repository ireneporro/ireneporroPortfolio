/* Hero headline: "<build them in code>." loads like a tag being written.
   The period appears first, then the letters load from right to left, each one
   rising in horizontal slices with a liquid gradient flowing through it. When the
   load ends the period keeps blinking like a cursor.
   Runs after motion.js has split the headline into words; static when reduced
   motion is on (motion.js never adds .motion then). */
(() => {
  const html = document.documentElement;
  const title = document.querySelector(".premium-hero h1");
  const words = title ? [...title.querySelectorAll(".hero-accent")] : [];
  if (!words.length) return;
  const animated = html.classList.contains("motion");

  // Wrap the phrase as a tag: "<" before the first word, ">" after the last.
  const open = Object.assign(document.createElement("span"), { className: "code-br", textContent: "<" });
  const close = Object.assign(document.createElement("span"), { className: "code-br", textContent: ">" });
  words[0].prepend(open);
  words[words.length - 1].append(close);

  // Split every glyph (brackets included) so each can load on its own.
  const chars = [];
  words.forEach((word) => {
    [...word.childNodes].forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        const frag = document.createDocumentFragment();
        [...node.textContent].forEach((ch) => {
          const span = document.createElement("span");
          span.className = "code-ch";
          span.textContent = ch;
          frag.append(span);
          chars.push(span);
        });
        node.replaceWith(frag);
      } else if (node.classList?.contains("code-br")) {
        node.classList.add("code-ch");
        chars.push(node);
      }
    });
    word.closest(".w-i")?.classList.add("code-word");
  });

  // The trailing period becomes the cursor.
  const last = words[words.length - 1].closest(".w-i") || words[words.length - 1].parentElement;
  const tail = last && [...last.childNodes].find((n) => n.nodeType === Node.TEXT_NODE && n.textContent.trim() === ".");
  const dot = Object.assign(document.createElement("span"), { className: "code-dot", textContent: "." });
  if (tail) tail.replaceWith(dot);

  // One continuous gradient across all glyphs: each glyph offsets the shared
  // background by its own position inside the headline.
  const measure = () => {
    const box = title.getBoundingClientRect();
    chars.forEach((span) => {
      const r = span.getBoundingClientRect();
      span.style.setProperty("--bx", `${(r.left - box.left).toFixed(1)}px`);
      span.style.setProperty("--by", `${(r.top - box.top).toFixed(1)}px`);
    });
  };
  title.classList.add("code-ready");
  measure();
  (document.fonts?.ready || Promise.resolve()).then(measure);
  addEventListener("resize", measure);

  if (!animated) { title.classList.add("code-done"); return; }

  // Hovering the headline shifts the tone of the gradient and drags it with the cursor.
  if (matchMedia("(hover: hover)").matches) {
    title.addEventListener("pointermove", (event) => {
      const box = title.getBoundingClientRect();
      const x = (event.clientX - box.left) / box.width - 0.5;
      const y = (event.clientY - box.top) / box.height - 0.5;
      title.style.setProperty("--hue", `${(x * 140 + y * 40).toFixed(1)}deg`);
      title.style.setProperty("--push", `${(x * 260).toFixed(1)}px`);
    });
    title.addEventListener("pointerleave", () => {
      title.style.setProperty("--hue", "0deg");
      title.style.setProperty("--push", "0px");
    });
  }

  title.classList.add("code-wait");
  chars.forEach((span, i) => span.style.setProperty("--d", `${(chars.length - 1 - i) * 55}ms`));

  const run = () => {
    measure();
    title.classList.remove("code-wait");
    title.classList.add("code-loading");
    const total = 380 + chars.length * 55 + 1000;
    setTimeout(() => {
      title.classList.remove("code-loading");
      title.classList.add("code-done");
    }, total);
  };

  // Start once the rest of the headline has risen in.
  const begin = () => setTimeout(run, 900);
  if (html.classList.contains("hero-go")) begin();
  else new MutationObserver((_, observer) => {
    if (!html.classList.contains("hero-go")) return;
    observer.disconnect();
    begin();
  }).observe(html, { attributes: true, attributeFilter: ["class"] });
})();
