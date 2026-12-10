/* Agent A · shared WebGL helpers for the raw-GL effects (aurora, portal swirl).
   A managed context is created only while its section is near the viewport and is released
   (WEBGL_lose_context) when the section is far, so only a couple of contexts are ever alive.
   Also exposes the intro gate: WebGL on the home waits until the particle intro has gone. */
(() => {
  const html = document.documentElement;

  // Resolves once the particle intro overlay is gone (or immediately when there is no intro).
  const introGone = new Promise((resolve) => {
    if (!html.classList.contains("intro")) { resolve(); return; }
    const done = () => {
      const overlay = document.querySelector(".intro-screen");
      if (!overlay || !overlay.isConnected) { resolve(); return; }
      // particles.js removes the overlay 1s after intro:done.
      new MutationObserver((_, mo) => { if (!overlay.isConnected) { mo.disconnect(); resolve(); } }).observe(overlay.parentNode, { childList: true });
      setTimeout(resolve, 1400);
    };
    document.addEventListener("intro:done", done, { once: true });
    if (!html.classList.contains("intro")) done();
  });

  function program(gl, vs, fs) {
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    return p;
  }

  // One big triangle covering the viewport, bound to attribute 0.
  function fullscreen(gl, prog) {
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "a");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  }

  /* managed(canvas, { section, margin, gate, setup(gl) → truthy, onReady(), onLost() })
     Returns { gl (null while unavailable), ok }. */
  function managed(canvas, opts) {
    const attrs = { antialias: false, alpha: false, depth: false, stencil: false, premultipliedAlpha: false, powerPreference: "low-power" };
    let gl = null, ext = null, ready = false, wanted = false, failed = false;
    const state = { get gl() { return ready ? gl : null; }, get failed() { return failed; } };
    canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); ready = false; opts.onLost?.(); });
    canvas.addEventListener("webglcontextrestored", () => { ready = !!opts.setup(gl); if (ready) opts.onReady?.(); });
    const acquire = () => {
      wanted = true;
      if (failed) return;
      if (!gl) {
        try { gl = canvas.getContext("webgl", attrs); } catch { gl = null; }
        if (!gl) { failed = true; opts.onFail?.(); return; }
        ext = gl.getExtension("WEBGL_lose_context");
        ready = !!opts.setup(gl);
        if (!ready) { failed = true; opts.onFail?.(); return; }
        opts.onReady?.();
      } else if (gl.isContextLost() && ext) {
        try { ext.restoreContext(); } catch { /* already restoring */ }
      }
    };
    const release = () => {
      wanted = false;
      if (gl && ext && !gl.isContextLost()) { try { ext.loseContext(); } catch { /* ignore */ } }
    };
    (opts.gate || Promise.resolve()).then(() => {
      new IntersectionObserver(([e]) => (e.isIntersecting ? acquire() : release()), { rootMargin: opts.margin || "40% 0px" }).observe(opts.section);
    });
    return state;
  }

  window.NextAGL = { introGone, program, fullscreen, managed };
})();
