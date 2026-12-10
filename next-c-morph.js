/* next-c-morph: device-morph-scroll with real screens (agent C). Port of the hub demo device-morph-scroll.
   Scroll progress through .nc-morph turns a desktop display (stage 0) into a phone (stage 1). The device
   swings in 3D mid-morph, the desktop screenshot scrolls, cross-fades to the phone screenshot, which then
   scrolls too. Driven by scroll only: scroll back up and it plays in reverse. Runs only while on screen. */
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const DEV = [
    { w: 780, h: 488, r: 16, bz: 10, st: 70 },  // desktop display on a stand
    { w: 290, h: 600, r: 46, bz: 10, st: 0 },   // phone
  ];
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  // Scroll progress p → stage s, with holds on each device.
  const stageAt = (p) => (p < 0.2 ? 0 : p > 0.72 ? 1 : ease((p - 0.2) / 0.52));

  document.querySelectorAll('[data-nc-morph]').forEach((root) => {
    const view = root.querySelector('.nc-morph__view'), copy = root.querySelector('.nc-morph__copy');
    const dev = root.querySelector('.nc-device'), screen = root.querySelector('.nc-device__screen');
    const island = root.querySelector('.nc-device__island'), cam = root.querySelector('.nc-device__cam');
    const stand = root.querySelector('.nc-device__stand'), shadow = root.querySelector('.nc-device__shadow');
    const [shotA, shotB] = root.querySelectorAll('.nc-shot');
    const ticks = [...root.querySelectorAll('.nc-morph__ticks span')], fill = root.querySelector('.nc-morph__ticks');
    const glow = root.querySelector('.nc-morph__glow');
    const statusBar = parseFloat(root.dataset.statusBar || '0');
    const cropB = parseFloat(root.dataset.cropLeft || '0');
    if (root.dataset.screenBg) screen.style.background = root.dataset.screenBg;
    root.classList.add('is-live');
    // Phones: the copy scrolls away before the device sticks, so the stage ticks travel with the device.
    const ticksEl = root.querySelector('.nc-morph__ticks');
    const placeTicks = () => { if (!ticksEl) return; const host = innerWidth <= 760 ? view : copy; if (ticksEl.parentElement !== host) host.append(ticksEl); };
    placeTicks();
    addEventListener('resize', placeTicks);

    let raf = 0, inView = false, time = 0, last = 0, s = 0, target = 0, p = 0;
    const progress = () => {
      // Measured from the moment the device view starts to stick until the track ends.
      // (offsetTop of a stuck element includes the stick offset, so measure the copy above it instead.)
      const r = root.getBoundingClientRect();
      const start = innerWidth <= 760 ? copy.offsetHeight + parseFloat(getComputedStyle(view).marginTop) : 0;
      const run = root.offsetHeight - start - view.offsetHeight;
      return run > 0 ? clamp01((-r.top - start) / run) : 0;
    };
    const imgH = (img, w) => (img.naturalWidth ? (w * img.naturalHeight) / img.naturalWidth : w * 1.6);

    function render() {
      const A = DEV[0], B = DEV[1], t = s;
      const w = lerp(A.w, B.w, t), h = lerp(A.h, B.h, t), r = lerp(A.r, B.r, t), bz = lerp(A.bz, B.bz, t), st = lerp(A.st, B.st, t);
      const vw = view.clientWidth, vh = view.clientHeight;
      const scale = Math.min(1, (vw * 0.94) / w, (vh * 0.8) / (h + st));
      const turn = Math.sin(Math.PI * t);
      const idle = Math.sin(time * 0.7);
      const ry = -30 * turn + idle * 3;
      const rx = 8 * turn + 2 + Math.cos(time * 0.5) * 1.2;
      const rz = 4 * turn;
      const lift = (st * scale) / 2;
      dev.style.width = `${w}px`; dev.style.height = `${h}px`; dev.style.borderRadius = `${r}px`;
      dev.style.transform = `translate(-50%, calc(-50% - ${lift.toFixed(1)}px)) scale(${scale.toFixed(4)}) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg)`;
      screen.style.inset = `${bz}px`; screen.style.borderRadius = `${Math.max(5, r - bz * 0.8)}px`;
      island.style.opacity = smooth(0.7, 1, t).toFixed(3);
      cam.style.opacity = (1 - smooth(0.3, 0.6, t)).toFixed(3);
      const standK = 1 - smooth(0, 0.45, t);
      stand.style.opacity = standK.toFixed(3);
      stand.style.height = `${A.st}px`;
      stand.style.transform = `translateX(-50%) scaleY(${standK.toFixed(3)})`;
      shadow.style.width = `${(w * scale * 0.9).toFixed(1)}px`;
      shadow.style.transform = `translate(-50%, ${((h + st) * scale / 2 - lift + 6).toFixed(1)}px) scale(${(1 - turn * 0.25).toFixed(3)})`;

      // Screens: the desktop page scrolls while it is on, then fades to the phone page, which scrolls in turn.
      const sw = w - 2 * bz, sh = h - 2 * bz;
      const fadeA = 1 - smooth(0.3, 0.62, t), fadeB = smooth(0.38, 0.7, t); // overlapping cross-fade: the screen is never empty
      const bar = statusBar * smooth(0.55, 0.9, t); // the phone screenshot starts below the island
      const ha = imgH(shotA, sw);
      // Optional crop of a flat band on the left of the phone screenshot (data-crop-left, in image px).
      const bw = shotB.naturalWidth ? sw * shotB.naturalWidth / (shotB.naturalWidth - cropB) : sw;
      const bx = shotB.naturalWidth ? -cropB / shotB.naturalWidth * bw : 0;
      const hb = imgH(shotB, bw);
      shotB.style.width = `${bw.toFixed(1)}px`;
      const ya = Math.max(0, Math.min(ha - sh, sh * 1.4)) * smooth(0.02, 0.3, p);
      const yb = Math.max(0, Math.min(hb - sh, sh * 1.3)) * smooth(0.7, 0.98, p);
      shotA.style.transform = `translate3d(0, ${(-ya).toFixed(1)}px, 0)`;
      shotB.style.transform = `translate3d(${bx.toFixed(1)}px, ${(bar - yb).toFixed(1)}px, 0)`;
      shotA.style.opacity = fadeA.toFixed(3);
      shotB.style.opacity = fadeB.toFixed(3);

      const active = t < 0.5 ? 0 : 1;
      ticks.forEach((el, i) => el.classList.toggle('is-on', i === active));
      if (fill) fill.style.setProperty('--fill', t.toFixed(3));
      if (glow) glow.style.setProperty('--gx', `${(innerWidth > 760 ? 68 : 50) + (innerWidth > 760 ? 4 : 0) * t}%`);
    }

    function frame(now) {
      const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
      time += dt;
      // Smooth the scroll input itself (≈ 0.1 per frame), so the screenshots inside scroll as softly as the
      // device turns; the stage then follows that smoothed progress through its ease-in-out.
      const raw = progress();
      p += (raw - p) * (1 - Math.exp(-dt * 6.5));
      if (Math.abs(raw - p) < 0.0004) p = raw;
      target = stageAt(p);
      s += (target - s) * (1 - Math.exp(-dt * 10));
      if (Math.abs(target - s) < 0.0005) s = target;
      render();
      raf = inView && !document.hidden ? requestAnimationFrame(frame) : 0;
    }
    const start = () => { if (!raf && inView && !document.hidden) { last = 0; raf = requestAnimationFrame(frame); } };
    new IntersectionObserver(([e]) => { inView = e.isIntersecting; if (inView) start(); }, { rootMargin: '10% 0px' }).observe(root);
    document.addEventListener('visibilitychange', start);
    [shotA, shotB].forEach((img) => { if (!img.complete) img.addEventListener('load', () => render(), { once: true }); });
    p = progress(); s = target = stageAt(p); render();
  });
})();
