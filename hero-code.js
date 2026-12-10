/* Hero headline: "<build them in code />" is typed like code.
   The rest of the headline rises (motion.js masked words). Then a caret appears where the phrase goes, blinks
   for a moment and types it one glyph at a time: the opening bracket, the words with a slightly uneven human
   rhythm, then the self-closing " />". When it's done only the caret keeps blinking.
   Hidden glyphs use visibility (not display), so the line never reflows while typing; the caret is zero-width.
   Static (everything visible, no caret) when reduced motion is on: motion.js never adds .motion then. */
(() => {
  const html = document.documentElement;
  const title = document.querySelector(".premium-hero h1");
  const accents = title ? [...title.querySelectorAll(".hero-accent")] : [];
  if (!accents.length) return;
  const make = (cls, text) => Object.assign(document.createElement("span"), { className: cls, textContent: text });

  // The phrase becomes a self-closing tag, as real JSX/HTML is written: "<build them in code />".
  // The sentence's period is dropped (a period inside or right after a tag isn't code).
  accents[0].prepend(make("hc-br hc-open", "<"));
  const lastAccent = accents[accents.length - 1];
  const tail = lastAccent.nextSibling;
  if (tail && tail.nodeType === Node.TEXT_NODE && tail.textContent.startsWith(".")) tail.textContent = tail.textContent.slice(1);
  // Non-breaking space, so "/>" never wraps onto a line of its own.
  lastAccent.append(document.createTextNode("\u00A0"), make("hc-br hc-slash", "/"), make("hc-br hc-close", ">"));
  title.classList.add("hc-ready");
  if (!html.classList.contains("motion")) return;

  // One span per glyph, in typing order.
  const glyphs = [];
  accents.forEach((accent, ai) => {
    [...accent.childNodes].forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        const frag = document.createDocumentFragment();
        [...node.textContent].forEach((ch) => {
          const s = make("tw", ch);
          frag.append(s);
          glyphs.push({ el: s, ch, wordStart: false });
        });
        node.replaceWith(frag);
      } else if (node.classList?.contains("hc-br") || node.classList?.contains("hc-dot")) {
        node.classList.add("tw");
        glyphs.push({ el: node, ch: node.textContent, wordStart: false });
      }
    });
    // The first glyph of every word after the first gets a little "space bar" pause.
    const first = glyphs.find((g) => accent.contains(g.el) && !g.el.classList.contains("hc-open"));
    if (ai > 0 && first) first.wordStart = true;
  });

  const caret = make("tw-caret", "");
  caret.setAttribute("aria-hidden", "true");

  const delayFor = (g, i) => {
    if (i === 0) return 0;
    if (g.ch === "\u00A0") return 110;
    if (g.ch === "/") return 100;
    if (g.ch === ">") return 80;
    let d = 40 + Math.random() * 32;          // 40–72 ms per letter: human, not mechanical
    if (g.wordStart) d += 75;                 // the space between words
    if (i === 1) d += 40;                      // a beat after the opening bracket
    return d;
  };

  let started = false;
  const type = () => {
    if (started) return;
    started = true;
    title.classList.add("tw-on");
    glyphs[0].el.before(caret);
    caret.classList.add("is-blink");
    let i = 0;
    const next = () => {
      const g = glyphs[i];
      g.el.classList.add("is-typed");
      g.el.after(caret);
      i++;
      if (i < glyphs.length) setTimeout(next, delayFor(glyphs[i], i));
      else {
        // Done: only the caret keeps blinking, after the closing bracket.
        setTimeout(() => {
          caret.classList.add("is-blink");
          title.classList.add("tw-done");
        }, 260);
      }
    };
    // Blink a couple of times before typing, like a cursor waiting in an editor.
    setTimeout(() => { caret.classList.remove("is-blink"); next(); }, 520);
  };

  // Start as the rest of the headline is landing (word rise: 1.3 s + 60 ms stagger), not after it fully settles.
  const words = title.querySelectorAll(".w-i").length || 12;
  const settleAt = 180 + words * 60 + 650;
  const begin = () => setTimeout(type, settleAt);
  if (html.classList.contains("hero-go")) begin();
  else new MutationObserver((_, observer) => {
    if (!html.classList.contains("hero-go")) return;
    observer.disconnect();
    begin();
  }).observe(html, { attributes: true, attributeFilter: ["class"] });
})();
