// Interactive hero Earth (homepage only).
// 1. Renders the Earth on a canvas as a lit sphere from an original
//    equirectangular texture (earth.jpg) plus a city-lights map. The CSS globe
//    underneath stays visible if the canvas or an image is unavailable.
// 2. Drag sideways (mouse, or a deliberate horizontal touch) or use the arrow
//    keys on the focused Earth to turn it. The scene's --day value moves
//    continuously Night -> Dawn -> Day and back while the surface turns.
// 3. On release: with a manual theme, the scene settles to the nearer of Day
//    and Night and that becomes the saved theme (same as the header switch).
//    In Auto, the turn is a preview and the scene eases back to the clock
//    theme. A click, a tiny movement, a vertical swipe, Escape, or a cancelled
//    touch leaves the preference untouched.
// Work stops while the hero is off screen or the tab is hidden; with Pause
// motion or reduced motion the Earth stays still and theme changes land at once.
(() => {
  const hero = document.querySelector('.hero-orbital');
  const globe = hero && hero.querySelector('.globe');
  const hit = hero && hero.querySelector('.globe-hit');
  const map = hero && hero.querySelector('.globe-map');
  const themes = window.portfolioTheme;
  if (!globe || !hit || !themes) return;
  const root = document.documentElement;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const coarse = window.matchMedia('(pointer: coarse)');
  const still = () => root.dataset.motion === 'off' || reduce.matches;

  const MOUSE_SLOP = 6;       // px before a mouse press becomes a drag
  const TOUCH_SLOP = 10;      // px before a touch counts as a horizontal drag
  const TURN = 0.85;          // globe widths of drag for Night -> Day
  const KEY_STEP = 0.1;       // --day change per arrow key
  const KEY_SETTLE = 1400;    // ms after the last key before the scene settles
  const SPIN = (Math.PI * 2) / 240000; // one turn every four minutes
  const START = 0.7;          // radians: longitude facing the viewer (~40°E)

  const wrap = (value, period) => ((value % period) + period) % period;
  // Phase 0 = night, 1 = day, 2 = night again; --day follows a triangle wave.
  const dayAt = phase => 1 - Math.abs(wrap(phase, 2) - 1);
  const shownDay = () => {
    const value = parseFloat(getComputedStyle(hero).getPropertyValue('--day'));
    return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
  };

  let rotation = START;
  let live = null;            // --day while a drag or key preview is active
  let drag = null;
  let keyTimer = 0;
  let renderer = { wake() {} };

  /* ---------- Scene value ---------- */

  function preview(day) {
    live = day;
    hero.style.setProperty('--day', day.toFixed(4));
    const scene = day >= 0.5 ? 'day' : 'night';
    if (hero.dataset.scene !== scene) hero.dataset.scene = scene;
    describe(day);
    renderer.wake();
  }

  // Removing the live value and applying the theme in the same frame lets the
  // scene ease from where it was released (instantly with motion off).
  function settle(day, cancelled) {
    clearTimeout(keyTimer);
    live = null;
    hero.classList.remove('is-dragging');
    hero.style.removeProperty('--day');
    delete hero.dataset.scene;
    if (!cancelled) {
      if (themes.preference() === 'auto') {
        hero.classList.add('is-returning');
        setTimeout(() => hero.classList.remove('is-returning'), 1000);
      } else {
        themes.choose(day >= 0.5 ? 'day' : 'night');
      }
    }
    describe();
    renderer.wake();
  }

  // CSS fallback globe: slide the flat map with the turn.
  function setSurface() {
    if (!map) return;
    const width = globe.clientWidth || 1;
    const shift = (START - rotation) * (width / 2);
    map.style.setProperty('--drag', `${(wrap(shift, width * 2) - width * 2).toFixed(1)}px`);
  }

  /* ---------- Pointer ---------- */

  hit.addEventListener('pointerdown', event => {
    if (event.button !== 0 || drag) return;
    drag = {
      id: event.pointerId, type: event.pointerType, x: event.clientX, y: event.clientY,
      active: false, width: globe.getBoundingClientRect().width,
      phase: live ?? shownDay(), day: null, rotation,
    };
    if (event.pointerType === 'mouse') {
      event.preventDefault();
      try { hit.setPointerCapture(event.pointerId); } catch { /* ignore */ }
    }
  });

  hit.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.active) {
      if (drag.type === 'mouse') {
        if (Math.abs(dx) < MOUSE_SLOP) return;
      } else {
        if (Math.abs(dx) < TOUCH_SLOP && Math.abs(dy) < TOUCH_SLOP) return;
        if (Math.abs(dy) >= Math.abs(dx)) { drag = null; return; } // a scroll, not a turn
      }
      drag.active = true;
      clearTimeout(keyTimer);
      hero.classList.remove('is-returning');
      hero.classList.add('is-dragging');
      try { hit.setPointerCapture(event.pointerId); } catch { /* pointer already gone */ }
    }
    drag.day = dayAt(drag.phase + dx / (drag.width * TURN));
    rotation = drag.rotation - dx / (drag.width / 2);
    setSurface();
    preview(drag.day);
  });

  function endDrag(event, cancelled) {
    if (!drag || (event && event.pointerId !== drag.id)) return;
    const finished = drag;
    drag = null;
    if (finished.active) settle(finished.day, cancelled);
  }
  hit.addEventListener('pointerup', event => endDrag(event, false));
  hit.addEventListener('pointercancel', event => endDrag(event, true));
  hit.addEventListener('lostpointercapture', event => { if (drag && drag.active) endDrag(event, true); });
  window.addEventListener('blur', () => { if (drag) endDrag(null, true); });
  window.addEventListener('keydown', event => { if (event.key === 'Escape' && drag) endDrag(null, true); });

  /* ---------- Keyboard: the Earth is a slider from Night to Day ---------- */

  hit.tabIndex = 0;
  hit.setAttribute('role', 'slider');
  hit.setAttribute('aria-valuemin', '0');
  hit.setAttribute('aria-valuemax', '100');
  hit.setAttribute('aria-describedby', 'globe-cue');
  hit.setAttribute('aria-label', 'Rotate Earth between Night and Day');

  function describe(day = live ?? (root.dataset.theme === 'day' ? 1 : 0)) {
    const label = day < 0.3 ? 'Night' : day > 0.7 ? 'Day' : 'Dawn';
    hit.setAttribute('aria-valuenow', String(Math.round(day * 100)));
    hit.setAttribute('aria-valuetext', live === null ? label : `${label} (preview)`);
  }

  hit.addEventListener('keydown', event => {
    const current = live ?? shownDay();
    let next;
    switch (event.key) {
      case 'ArrowRight': case 'ArrowUp': next = current + KEY_STEP; break;
      case 'ArrowLeft': case 'ArrowDown': next = current - KEY_STEP; break;
      case 'PageUp': next = current + 0.25; break;
      case 'PageDown': next = current - 0.25; break;
      case 'Home': next = 0; break;
      case 'End': next = 1; break;
      case 'Enter': case ' ':
        if (live !== null) { event.preventDefault(); settle(live, false); }
        return;
      case 'Escape':
        if (live !== null) { event.preventDefault(); settle(live, true); }
        return;
      default: return;
    }
    event.preventDefault();
    next = Math.min(1, Math.max(0, next));
    hero.classList.remove('is-returning');
    rotation -= (next - current) * TURN * 2;
    setSurface();
    preview(next);
    clearTimeout(keyTimer);
    keyTimer = setTimeout(() => { if (live !== null && !drag) settle(live, false); }, KEY_SETTLE);
  });
  hit.addEventListener('blur', () => { if (live !== null && !drag) settle(live, false); });

  /* ---------- Canvas renderer ---------- */

  renderer = (() => {
    const idle = { wake() {} };
    const canvas = document.createElement('canvas');
    const context = canvas.getContext && canvas.getContext('2d');
    if (!context || !window.Image || !window.ResizeObserver) return idle;
    canvas.className = 'globe-canvas';
    canvas.setAttribute('aria-hidden', 'true');

    const TEX_W = 1536, TEX_H = 768, LIGHT_W = 1024, LIGHT_H = 512;
    const TILT = 0.36;        // the north pole leans toward the viewer
    let tex = null, lights = null, image = null, size = 0;
    let inside, lonCol, row, nx, ny, nz, edge;
    let frame = 0, ready = false, visible = true, lastTime = 0, lastDraw = 0, lastDay = -1, lastRotation = NaN, quiet = 0;

    function pixels(src, width, height) {
      return new Promise((resolve, reject) => {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => {
          try {
            const buffer = document.createElement('canvas');
            buffer.width = width; buffer.height = height;
            const ctx = buffer.getContext('2d');
            ctx.drawImage(img, 0, 0, width, height);
            resolve(ctx.getImageData(0, 0, width, height).data);
          } catch (error) { reject(error); }
        };
        img.onerror = reject;
        img.src = src;
      });
    }

    function geometry() {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const cap = coarse.matches ? 560 : 760;
      const next = Math.max(64, Math.min(cap, Math.round(globe.clientWidth * ratio)));
      if (next === size && image) return;
      size = next;
      canvas.width = canvas.height = size;
      image = context.createImageData(size, size);
      const count = size * size;
      const list = [];
      lonCol = new Float32Array(count); row = new Int32Array(count);
      nx = new Float32Array(count); ny = new Float32Array(count); nz = new Float32Array(count); edge = new Float32Array(count);
      const half = size / 2, cosT = Math.cos(TILT), sinT = Math.sin(TILT);
      for (let j = 0; j < size; j++) {
        for (let i = 0; i < size; i++) {
          const x = (i + 0.5 - half) / half, y = (j + 0.5 - half) / half;
          const r = Math.hypot(x, y);
          const coverage = Math.min(1, Math.max(0, (1 - r) * half + 0.5));
          if (coverage <= 0) continue;
          const k = j * size + i;
          const z = Math.sqrt(Math.max(0, 1 - Math.min(1, r * r)));
          // Screen axes: x right, y down, z toward the viewer.
          // Up = (0, -cosT, sinT); forward = (0, sinT, cosT).
          const lat = Math.asin(Math.max(-1, Math.min(1, -y * cosT + z * sinT)));
          const lon = Math.atan2(x, y * sinT + z * cosT);
          lonCol[k] = (lon / (Math.PI * 2) + 0.5) * TEX_W;
          row[k] = Math.min(TEX_H - 1, Math.max(0, Math.floor((0.5 - lat / Math.PI) * TEX_H)));
          nx[k] = x; ny[k] = y; nz[k] = z; edge[k] = coverage;
          list.push(k);
        }
      }
      inside = Int32Array.from(list);
      lastDay = -1;
    }

    function draw(day) {
      const data = image.data;
      // Sun direction: behind the Earth at Night, at the limb at Dawn, in front
      // and to the upper right by Day (matches the CSS sun position).
      const angle = (108 - day * 58) * Math.PI / 180;
      const sz = Math.max(-1, Math.min(0.8, -1 + 1.75 * day));
      const spread = Math.sqrt(1 - sz * sz);
      const sx = Math.sin(angle) * spread, sy = -Math.cos(angle) * spread;
      const dawn = 1 - Math.abs(2 * day - 1);
      const shift = (rotation / (Math.PI * 2)) * TEX_W;
      const lightScale = LIGHT_W / TEX_W;
      for (let n = 0; n < inside.length; n++) {
        const k = inside[n];
        let c = lonCol[k] + shift;
        c -= TEX_W * Math.floor(c / TEX_W);
        const col = c | 0;
        const t = (row[k] * TEX_W + col) * 4;
        const r = tex[t], g = tex[t + 1], b = tex[t + 2];
        const x = nx[k], y = ny[k], z = nz[k];
        const d = x * sx + y * sy + z * sz;
        let lit = (d + 0.1) / 0.28;
        lit = lit < 0 ? 0 : lit > 1 ? 1 : lit;
        lit = lit * lit * (3 - 2 * lit);
        const bright = 0.34 + 0.86 * Math.sqrt(d > 0 ? d : 0);
        const limb = 0.6 + 0.4 * z;
        // Night side: a dim, cool surface with a faint fill from the upper
        // left, plus warm city lights.
        let fill = -0.5 * x - 0.55 * y + 0.67 * z;
        fill = 0.62 + 0.55 * (fill > 0 ? fill : 0);
        let city = 0;
        if (lights) {
          const lr = Math.min(LIGHT_H - 1, (row[k] * lightScale) | 0);
          city = lights[(lr * LIGHT_W + ((col * lightScale) | 0)) * 4] / 255;
        }
        const glow = city * city * (1 - lit) * 0.9;
        const nr = r * 0.12 * fill + 255 * glow;
        const ng = g * 0.2 * fill + 200 * glow;
        const nb = b * 0.42 * fill + 130 * glow;
        const dr = r * bright, dg = g * bright, db = b * bright * 0.98;
        // A narrow warm band along the terminator at dawn.
        const q = (d - 0.02) / 0.075;
        const band = dawn * Math.exp(-q * q) * 0.3;
        const rr = (nr + (dr - nr) * lit) * limb + 255 * band;
        const gg = (ng + (dg - ng) * lit) * limb + 132 * band;
        const bb = (nb + (db - nb) * lit) * limb + 64 * band;
        const o = k * 4;
        data[o] = rr > 255 ? 255 : rr;
        data[o + 1] = gg > 255 ? 255 : gg;
        data[o + 2] = bb > 255 ? 255 : bb;
        data[o + 3] = edge[k] * 255;
      }
      context.putImageData(image, 0, 0);
      lastDay = day;
      lastRotation = rotation;
    }

    const spinning = () => !still() && !drag && live === null;

    function tick(time) {
      frame = 0;
      if (!ready || !visible || document.hidden) { lastTime = 0; return; }
      const elapsed = lastTime ? Math.min(time - lastTime, 100) : 16;
      lastTime = time;
      if (spinning()) rotation -= elapsed * SPIN;
      const day = live ?? shownDay();
      const changed = Math.abs(day - lastDay) > 0.0004 || (!spinning() && rotation !== lastRotation);
      const due = spinning() && time - lastDraw > (coarse.matches ? 66 : 40);
      if (changed || due) { draw(day); lastDraw = time; quiet = 0; } else quiet++;
      // Keep running while spinning, interacting, or easing; then stop.
      if (spinning() || drag || live !== null || quiet < 12) frame = requestAnimationFrame(tick);
    }

    function wake() {
      if (!frame && ready && visible && !document.hidden) { quiet = 0; frame = requestAnimationFrame(tick); }
    }

    function start() {
      Promise.all([
        pixels('/assets/earth.jpg', TEX_W, TEX_H),
        pixels('/assets/earth-lights.jpg', LIGHT_W, LIGHT_H).catch(() => null),
      ]).then(([surface, night]) => {
        tex = surface;
        lights = night;
        geometry();
        draw(live ?? shownDay());
        globe.insertBefore(canvas, globe.querySelector('.globe-atmo'));
        ready = true;
        requestAnimationFrame(() => globe.classList.add('has-canvas'));
        new ResizeObserver(() => { geometry(); draw(live ?? shownDay()); }).observe(globe);
        wake();
      }).catch(() => { /* keep the CSS globe */ });
    }

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(entries => {
        visible = entries[entries.length - 1].isIntersecting;
        if (visible) wake();
      }).observe(hero);
    }
    document.addEventListener('visibilitychange', wake);
    new MutationObserver(wake).observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-motion'] });
    reduce.addEventListener('change', wake);
    if (document.readyState === 'complete') start();
    else window.addEventListener('load', start, { once: true });
    return { wake };
  })();

  describe();
  new MutationObserver(() => { if (live === null) describe(); }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
})();
