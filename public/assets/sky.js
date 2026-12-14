// Live star layer for the orbital hero (homepage only).
// A seeded set of stars sits in front of the Milky Way image: most are faint
// pinpoints, a few are brighter with a soft falloff, and a handful shimmer.
// The sky behind the headline is kept sparse. With a mouse, the layers shift
// against the pointer anywhere over the hero: the nearest of these stars up to
// about 9 px, the CSS star field about 4-6 px, the Milky Way about 3 px (via
// --px / --py), easing toward the pointer and back to rest when it leaves. As the
// sun rises (globe.js sends 'orbit:light'), stars near it fade first.
// A loop runs only while something moves or shimmers, and only when the hero
// is on screen and the tab is visible; with Pause motion or reduced motion the
// stars are drawn once and stay still.
(() => {
  const hero = document.querySelector('.hero-orbital');
  const canvas = hero && hero.querySelector('.sky-canvas');
  const copy = hero && hero.querySelector('.hero-inner');
  if (!canvas || !canvas.getContext) return;
  const context = canvas.getContext('2d');
  const root = document.documentElement;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => root.dataset.motion === 'off' || reduce.matches;

  const SEED = 20261213;
  const PARALLAX = 9;           // px shift of the nearest stars with the pointer at the hero edge
  const EASE = 0.06;
  const COLORS = ['#ffffff', '#eef2ff', '#d6e4ff', '#c3e2ff', '#fff1d6', '#ffe2c4'];

  let width = 0, height = 0, ratio = 1, stars = [];
  let shiftX = 0, shiftY = 0, aimX = 0, aimY = 0;
  let light = { day: 0, sunX: 0, sunY: 0 };
  let frame = 0, onScreen = true, lastDraw = 0;

  function random(seed) {
    return () => {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function layout() {
    const box = hero.getBoundingClientRect();
    width = box.width; height = box.height;
    ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);

    // Earth's arc, as globe.js and the CSS define it: stars stay above it.
    const k = parseFloat(getComputedStyle(hero).getPropertyValue('--earth-k')) || 1.3;
    const R = (k * width) / 2, cx = width / 2, cy = height + R / 2;
    const text = copy ? copy.getBoundingClientRect() : null;
    const quiet = text && { left: text.left - box.left, right: text.right - box.left, top: text.top - box.top - 20, bottom: text.bottom - box.top + 10 };

    const next = random(SEED);
    const count = Math.round(Math.min(420, Math.max(120, (width * height) / 4200)));
    stars = [];
    for (let i = 0; i < count * 2 && stars.length < count; i++) {
      const x = next() * width, y = next() * height;
      if (Math.hypot(x - cx, y - cy) < R + 3) continue;
      if (quiet && x > quiet.left && x < quiet.right && y > quiet.top && y < quiet.bottom && next() > 0.22) continue;
      const roll = next();
      const bright = roll > 0.93;
      const depth = bright ? 0.6 + next() * 0.4 : 0.35 + next() * 0.5;
      stars.push({
        x, y, depth, bright,
        size: bright ? 0.9 + next() * 0.8 : 0.3 + next() * 0.55,
        alpha: bright ? 0.7 + next() * 0.3 : 0.25 + next() * 0.5,
        color: COLORS[Math.floor(next() * COLORS.length)],
        shimmer: next() < 0.07 ? { speed: 0.6 + next() * 1.2, phase: next() * 6.28 } : null,
      });
    }
    draw(performance.now());
  }

  function draw(now) {
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    const sunUp = Math.min(1, Math.max(0, (light.day - 0.2) / 0.4));
    const reach = width * (0.18 + light.day * 0.5);
    const shimmering = !still();
    for (const star of stars) {
      let alpha = star.alpha;
      if (star.shimmer && shimmering) alpha *= 0.65 + 0.35 * Math.sin(now / 1000 * star.shimmer.speed + star.shimmer.phase);
      if (sunUp > 0) {
        const d = Math.hypot(star.x - light.sunX, star.y - light.sunY);
        alpha *= 1 - sunUp * Math.exp(-(d * d) / (reach * reach));
      }
      if (alpha < 0.02) continue;
      const x = star.x + shiftX * star.depth, y = star.y + shiftY * star.depth;
      context.globalAlpha = alpha;
      if (star.bright) {
        const glow = context.createRadialGradient(x, y, 0, x, y, star.size * 4.5);
        glow.addColorStop(0, star.color);
        glow.addColorStop(0.25, `${star.color}55`);
        glow.addColorStop(1, `${star.color}00`);
        context.fillStyle = glow;
        context.fillRect(x - star.size * 4.5, y - star.size * 4.5, star.size * 9, star.size * 9);
      }
      context.fillStyle = star.color;
      context.beginPath();
      context.arc(x, y, star.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    hero.style.setProperty('--px', `${shiftX.toFixed(2)}px`);
    hero.style.setProperty('--py', `${shiftY.toFixed(2)}px`);
  }

  function tick(now) {
    frame = 0;
    if (!onScreen || document.hidden) return;
    shiftX += (aimX - shiftX) * EASE;
    shiftY += (aimY - shiftY) * EASE;
    const settling = Math.abs(aimX - shiftX) > 0.05 || Math.abs(aimY - shiftY) > 0.05;
    if (!settling) { shiftX = aimX; shiftY = aimY; }
    const shimmering = !still() && light.day < 0.9;
    if (settling || now - lastDraw > 66) { draw(now); lastDraw = now; }
    if (settling || shimmering) frame = requestAnimationFrame(tick);
  }
  const wake = () => { if (!frame && onScreen && !document.hidden) frame = requestAnimationFrame(tick); };

  hero.addEventListener('pointermove', event => {
    if (!finePointer.matches || still() || event.pointerType !== 'mouse' || hero.classList.contains('is-dragging')) return;
    const box = hero.getBoundingClientRect();
    aimX = -((event.clientX - box.left) / box.width - 0.5) * 2 * PARALLAX;
    aimY = -((event.clientY - box.top) / box.height - 0.5) * 2 * PARALLAX * 0.6;
    wake();
  });
  hero.addEventListener('pointerleave', () => { aimX = 0; aimY = 0; wake(); });
  hero.addEventListener('orbit:light', event => { light = event.detail; if (!frame) draw(performance.now()); });

  const settle = () => {
    if (still()) { aimX = aimY = shiftX = shiftY = 0; }
    draw(performance.now());
    wake();
  };
  new MutationObserver(settle).observe(root, { attributes: true, attributeFilter: ['data-motion', 'data-theme'] });
  reduce.addEventListener('change', settle);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      onScreen = entries[entries.length - 1].isIntersecting;
      if (onScreen) wake();
    }).observe(hero);
  }
  document.addEventListener('visibilitychange', wake);
  if ('ResizeObserver' in window) new ResizeObserver(layout).observe(hero);
  light.day = root.dataset.theme === 'day' ? 1 : 0;
  layout();
  wake();
})();
