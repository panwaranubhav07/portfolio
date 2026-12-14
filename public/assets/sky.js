// Live star layer for the orbital hero (homepage only).
// A seeded set of stars sits in front of the Milky Way image: most are faint
// pinpoints, a few are brighter with a soft falloff, and a handful shimmer.
// The sky behind the headline is kept sparse.
//
// With a mouse or trackpad, two things happen over the hero:
// 1. Scatter. Each star keeps its home position and sits on its own slightly
//    under-damped spring. The pointer's path since the last frame (a segment,
//    so fast sweeps still reach every star they cross) pushes stars within
//    RADIUS outward, strongest near the path, plus a small kick along the
//    sweep direction. Faster sweeps push harder; nearer (deeper) stars move
//    more. Offsets and speeds are clamped, so back-and-forth cannot build up.
//    When the pointer stops or leaves, the springs overshoot slightly, wobble
//    once or twice and settle in about 0.5-0.9 s.
// 2. Depth. The layers shift against the pointer: these stars up to ~9 px,
//    the CSS star field ~4-6 px and the Milky Way ~4.5 px (via --px / --py).
//
// Physics runs in fixed 1/120 s steps, so it behaves the same at any refresh
// rate. As the sun rises (globe.js sends 'orbit:light'), stars near it fade,
// which also makes the effect quieter in Day. One requestAnimationFrame loop
// runs only while something moves or shimmers, the hero is on screen and the
// tab is visible. With Pause motion or reduced motion nothing reacts.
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
  const PARALLAX_RATE = 3.7;    // 1/s: eases about 6% per 60 Hz frame
  const RADIUS = 180;           // px around the pointer's path that stars react to
  const PUSH_REST = 12;         // px a nearby foreground star yields to a slow pointer
  const PUSH_FAST = 64;         // extra px at full sweep speed
  const FAST = 1400;            // px/s counted as a full-speed sweep
  const ALONG = 0.32;           // share of the push given along the sweep direction
  const MAX_OFFSET = 46;        // px clamp for the nearest stars
  const MAX_SPEED = 900;        // px/s clamp per star
  const STEP = 1 / 120;         // s, fixed physics step
  const COLORS = ['#ffffff', '#eef2ff', '#d6e4ff', '#c3e2ff', '#fff1d6', '#ffe2c4'];

  let width = 0, height = 0, ratio = 1, stars = [];
  let shiftX = 0, shiftY = 0, aimX = 0, aimY = 0;
  let light = { day: 0, sunX: 0, sunY: 0 };
  let frame = 0, onScreen = true, lastDraw = 0, lastTick = 0;
  let pointer = null, trail = null, sweep = 0, dirX = 0, dirY = 0, awake = false;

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
    // Spring settings from a separate seed, so the star layout is unchanged.
    // omega 11-16 rad/s with damping 0.32-0.42: one or two visible wobbles.
    const vary = random(SEED + 1);
    for (const star of stars) {
      star.ox = star.oy = star.vx = star.vy = 0;
      star.omega = 11 + vary() * 5;
      star.zeta = 0.32 + vary() * 0.1;
      star.reach = Math.pow(star.depth, 1.4);   // foreground stars move most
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
      const x = star.x + star.ox + shiftX * star.depth, y = star.y + star.oy + shiftY * star.depth;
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

  // Push stars away from the segment a -> b (the pointer's path over one step).
  function scatter(ax, ay, bx, by) {
    const sx = bx - ax, sy = by - ay, len2 = sx * sx + sy * sy;
    const strength = PUSH_REST + PUSH_FAST * Math.min(1, sweep / FAST);
    const minX = Math.min(ax, bx) - RADIUS, maxX = Math.max(ax, bx) + RADIUS;
    const minY = Math.min(ay, by) - RADIUS, maxY = Math.max(ay, by) + RADIUS;
    for (const star of stars) {
      const px = star.x + star.ox, py = star.y + star.oy;
      if (px < minX || px > maxX || py < minY || py > maxY) continue;
      const t = len2 ? Math.max(0, Math.min(1, ((px - ax) * sx + (py - ay) * sy) / len2)) : 0;
      const cx = ax + sx * t, cy = ay + sy * t;
      let dx = px - cx, dy = py - cy;
      const d = Math.hypot(dx, dy);
      if (d >= RADIUS) continue;
      if (d < 0.5) { dx = -dirY || 1; dy = dirX; } else { dx /= d; dy /= d; }
      const fall = 1 - d / RADIUS, f = fall * fall * (3 - 2 * fall);   // soft edge
      // Target offset this push asks for; the spring turns it into a force.
      const want = strength * f * star.reach;
      const k = star.omega * star.omega;
      star.vx += (dx * want + dirX * want * ALONG) * k * STEP;
      star.vy += (dy * want + dirY * want * ALONG) * k * STEP;
    }
  }

  function physics(dt) {
    let moving = false;
    // Sweep speed decays quickly once the pointer stops.
    sweep *= Math.exp(-dt * 10);
    const steps = Math.min(12, Math.max(1, Math.round(dt / STEP)));
    for (let i = 0; i < steps; i++) {
      if (pointer && trail) {
        const fx = trail.x + (pointer.x - trail.x) / (steps - i);
        const fy = trail.y + (pointer.y - trail.y) / (steps - i);
        scatter(trail.x, trail.y, fx, fy);
        trail = { x: fx, y: fy };
      }
      for (const star of stars) {
        if (!star.ox && !star.oy && !star.vx && !star.vy) continue;
        const k = star.omega * star.omega, c = 2 * star.zeta * star.omega;
        star.vx += (-k * star.ox - c * star.vx) * STEP;
        star.vy += (-k * star.oy - c * star.vy) * STEP;
        const v = Math.hypot(star.vx, star.vy);
        if (v > MAX_SPEED) { star.vx *= MAX_SPEED / v; star.vy *= MAX_SPEED / v; }
        star.ox += star.vx * STEP;
        star.oy += star.vy * STEP;
        const limit = MAX_OFFSET * star.reach, o = Math.hypot(star.ox, star.oy);
        if (o > limit) {
          star.ox *= limit / o; star.oy *= limit / o;
          const out = (star.vx * star.ox + star.vy * star.oy) / limit;   // drop outward speed at the limit
          if (out > 0) { star.vx -= out * star.ox / limit; star.vy -= out * star.oy / limit; }
        }
        if (Math.abs(star.ox) < 0.02 && Math.abs(star.oy) < 0.02 && Math.abs(star.vx) < 0.5 && Math.abs(star.vy) < 0.5) {
          star.ox = star.oy = star.vx = star.vy = 0;
        } else moving = true;
      }
    }
    return moving;
  }

  function reset() {
    aimX = aimY = shiftX = shiftY = 0;
    pointer = trail = null; sweep = 0;
    for (const star of stars) star.ox = star.oy = star.vx = star.vy = 0;
  }

  function tick(now) {
    frame = 0;
    if (!onScreen || document.hidden) { lastTick = 0; return; }
    const dt = lastTick ? Math.min(0.1, (now - lastTick) / 1000) : 1 / 60;
    lastTick = now;
    const ease = 1 - Math.exp(-dt * PARALLAX_RATE);
    shiftX += (aimX - shiftX) * ease;
    shiftY += (aimY - shiftY) * ease;
    const settling = Math.abs(aimX - shiftX) > 0.05 || Math.abs(aimY - shiftY) > 0.05;
    if (!settling) { shiftX = aimX; shiftY = aimY; }
    awake = physics(dt) || (pointer && sweep > 1);
    const shimmering = !still() && light.day < 0.9;
    if (settling || awake || now - lastDraw > 66) { draw(now); lastDraw = now; }
    if (settling || awake || shimmering || pointer) frame = requestAnimationFrame(tick);
    else lastTick = 0;
  }
  const wake = () => { if (!frame && onScreen && !document.hidden) frame = requestAnimationFrame(tick); };

  hero.addEventListener('pointermove', event => {
    if (!finePointer.matches || still() || event.pointerType !== 'mouse') return;
    if (hero.classList.contains('is-dragging')) { pointer = trail = null; return; }   // Earth drag owns the pointer
    const box = hero.getBoundingClientRect();
    const x = event.clientX - box.left, y = event.clientY - box.top;
    aimX = -(x / box.width - 0.5) * 2 * PARALLAX;
    aimY = -(y / box.height - 0.5) * 2 * PARALLAX * 0.6;
    if (pointer) {
      const dx = x - pointer.x, dy = y - pointer.y, d = Math.hypot(dx, dy);
      const dt = Math.max(8, event.timeStamp - pointer.t) / 1000;
      if (d > 0.5) { dirX = dx / d; dirY = dy / d; }
      sweep = Math.min(FAST * 1.5, Math.max(sweep * 0.6, d / dt));
    }
    if (!trail) trail = { x, y };
    pointer = { x, y, t: event.timeStamp };
    wake();
  });
  hero.addEventListener('pointerleave', () => { aimX = 0; aimY = 0; pointer = trail = null; wake(); });
  hero.addEventListener('orbit:light', event => { light = event.detail; if (!frame) draw(performance.now()); });

  const settle = () => {
    if (still()) reset();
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
