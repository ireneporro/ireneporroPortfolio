/* Agent A · hero aurora (shader-aurora, tinted violet + acid lime).
   Domain-warped noise behind the existing headline. Starts after the particle intro has left,
   renders only while the hero is on screen, and its context is released when the hero is far away.
   Reduced motion: one still frame. Without WebGL the CSS gradient (.a-sky) stays.
   Calm ambient only: it does not react to the pointer (the hero has no pointer effect). */
(() => {
  const hero = document.querySelector(".premium-hero");
  const canvas = hero?.querySelector(".a-aurora");
  if (!hero || !canvas || !window.NextAGL) return;
  const { introGone, program, fullscreen, managed } = window.NextAGL;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const VERT = "attribute vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }";
  const FRAG = `
    precision highp float;
    uniform vec2 uRes; uniform float uTime;
    uniform vec3 uBg, uC1, uC2, uC3, uC4;
    float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
    }
    float fbm(vec2 p) {
      float v = 0., a = .5; mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
      for (int i = 0; i < 5; i++) { v += a * noise(p); p = m * p; a *= .5; }
      return v;
    }
    void main() {
      vec2 uv = gl_FragCoord.xy / uRes;
      float asp = uRes.x / uRes.y;
      vec2 p = vec2(uv.x * asp, uv.y);
      float t = uTime * .06;
      vec2 q = vec2(fbm(p * 1.3 + vec2(0., t)), fbm(p * 1.3 + vec2(5.2, 1.3) - t * .8));
      vec2 r = vec2(fbm(p * 1.1 + 3.2 * q + vec2(1.7, 9.2) + t * 1.3),
                    fbm(p * 1.1 + 3.2 * q + vec2(8.3, 2.8) - t * .9));
      float f = fbm(p * 1.4 + 2.6 * r);
      // Body: deep violet where the field is dense, plum folds on top.
      vec3 col = mix(uBg, uC1, smoothstep(.2, .85, f) * .95);
      col = mix(col, uC3, smoothstep(.5, 1., r.x) * .6);
      // Curtain 1 (lilac): leans to the right half, behind the laptop.
      float streak = .4 + .6 * noise(vec2((p.x + r.x * .5) * 14., t * 1.5));
      float y1 = .7 + (q.x - .5) * .5 + .07 * sin(p.x * 1.7 + t * 2.);
      float d1 = uv.y - y1, w1 = .07 + .05 * r.y;
      float core = exp(-d1 * d1 / (w1 * w1));
      float tail = smoothstep(-.03, .03, d1) * exp(-max(d1, 0.) * 3.2);
      float side = smoothstep(.05, .75, uv.x);
      col += uC2 * (core * .62 + tail * .38) * streak * (.35 + .65 * side);
      col = mix(col, uC3, clamp(tail * streak * .6, 0., 1.) * smoothstep(.04, .3, d1));
      // Curtain 2 (acid lime): faint and low, drifting the other way.
      float y2 = .24 + (q.y - .5) * .45 + .06 * sin(p.x * 2.3 - t * 1.6);
      float d2 = uv.y - y2;
      float glow2 = exp(-d2 * d2 / .008) + smoothstep(-.03, .03, d2) * exp(-max(d2, 0.) * 5.) * .35;
      col += uC4 * glow2 * (.25 + .5 * noise(vec2(p.x * 9. + r.y * 3., t))) * .22 * side;
      col = mix(uBg, col, .3 + .7 * smoothstep(-.1, .55, uv.y));
      col *= mix(.6, 1., smoothstep(1.2, .25, length((uv - .5) * vec2(1.1, 1.25))));
      col = col / (1. + col * .2);
      col += (hash(gl_FragCoord.xy + fract(uTime * 7.3) * 91.7) - .5) * .03;
      gl_FragColor = vec4(col, 1.);
    }`;

  const css = getComputedStyle(hero);
  const rgb = (v, fb) => { const h = (css.getPropertyValue(v).trim() || fb).replace("#", ""); const n = parseInt(h.length === 3 ? h.replace(/./g, "$&$&") : h, 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
  const palette = [["uBg", "--sky-bg", "#0b0a10"], ["uC1", "--sky-1", "#1f1233"], ["uC2", "--sky-2", "#b8a6ff"], ["uC3", "--sky-3", "#5a2d68"], ["uC4", "--sky-4", "#dfff5d"]];

  let U = {}, W = 0, H = 0;
  const SCALE = 0.7; // soft noise: fewer pixels buy speed, not detail
  const ctx = managed(canvas, {
    section: hero,
    margin: "30% 0px",
    gate: introGone,
    setup(gl) {
      const prog = program(gl, VERT, FRAG);
      if (!prog) return false;
      fullscreen(gl, prog);
      U = {};
      ["uRes", "uTime", "uBg", "uC1", "uC2", "uC3", "uC4"].forEach((n) => (U[n] = gl.getUniformLocation(prog, n)));
      palette.forEach(([u, v, fb]) => gl.uniform3fv(U[u], rgb(v, fb)));
      W = H = 0;
      return true;
    },
    onReady() { resize(); draw(); canvas.classList.add("is-on"); loop(); },
    onLost() { stop(); },
  });

  function resize() {
    const gl = ctx.gl; if (!gl) return;
    const w = Math.max(1, Math.round(hero.clientWidth * SCALE)), h = Math.max(1, Math.round(hero.clientHeight * SCALE));
    if (w !== W || h !== H) { W = w; H = h; canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
    gl.uniform2f(U.uRes, w, h);
  }

  let time = 8, last = 0, raf = 0, visible = true;
  function draw() {
    const gl = ctx.gl; if (!gl) return;
    gl.uniform1f(U.uTime, time);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function frame(now) {
    raf = 0;
    const dt = Math.min(.05, Math.max(0, (now - last) / 1000) || 0); last = now; time += dt;
    draw(); loop();
  }
  function loop() { if (!raf && visible && !document.hidden && !reduce && ctx.gl) raf = requestAnimationFrame(frame); }
  function stop() { cancelAnimationFrame(raf); raf = 0; }

  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) loop(); else stop(); }).observe(hero);
  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : loop()));
  let rt = 0;
  addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { resize(); draw(); }, 80); });
})();
