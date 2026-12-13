// Interactive star layer for the Night hero (homepage only).
// A modest set of seeded stars, concentrated around the globe's outline and
// sparse behind the headline. With a mouse, the layers shift slightly against
// the pointer (near stars more than far ones, including the CSS star field),
// nearby stars ease aside, and everything settles back when it leaves. One
// requestAnimationFrame loop runs only while stars are moving, and only when
// the hero is on screen, the tab is visible, Night is active, motion is on, and
// the device has a fine hover pointer. Otherwise the stars are drawn once and
// stay still. Without this file the CSS star field and Earth remain.
(() => {
  const hero = document.querySelector('.hero-orbital');
  const canvas = hero && hero.querySelector('.sky-canvas');
  const field = hero && hero.querySelector('.starfield');
  const copy = hero && hero.querySelector('.hero-inner');
  const earth = hero && hero.querySelector('.globe');
  if (!canvas || !earth || !canvas.getContext) return;
  const context = canvas.getContext('2d');
  const root = document.documentElement;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');

  const SEED = 20261213;
  const RADIUS = 120;      // px around the pointer that stars avoid
  const PUSH = 30;         // max displacement in px
  const EASE = 0.12;       // fraction of the remaining distance moved per frame
  const PARALLAX = 14;     // max layer shift in px for the nearest stars
  const PARALLAX_EASE = 0.06;
  const COLORS = ['#ffffff', '#e6ecff', '#cfe0ff', '#bfe9ff', '#ffe9c7'];

  let width = 0, height = 0, ratio = 1, stars = [];
  let pointer = null, frame = 0, onScreen = true;
  let shiftX = 0, shiftY = 0, aimX = 0, aimY = 0;

  function random(seed) {
    return () => {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const interactive = () => finePointer.matches && root.dataset.theme !== 'day'
    && root.dataset.motion !== 'off' && onScreen && !document.hidden;

  function layout() {
    const box = hero.getBoundingClientRect();
    const globe = earth.getBoundingClientRect();
    width = box.width; height = box.height;
    ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);

    const r = globe.width / 2;
    const cx = globe.left - box.left + r;
    const cy = globe.top - box.top + r;
    hero.style.setProperty('--gx', `${Math.round(cx)}px`);
    hero.style.setProperty('--gy', `${Math.round(cy)}px`);
    const text = copy ? copy.getBoundingClientRect() : null;
    const quiet = text && {
      left: text.left - box.left - 40, right: text.right - box.left + 40,
      top: text.top - box.top - 30, bottom: text.bottom - box.top + 30,
    };
    const behindCopy = (x, y) => quiet && x > quiet.left && x < quiet.right && y > quiet.top && y < quiet.bottom;

    const next = random(SEED);
    const count = width < 640 ? 190 : width < 1100 ? 300 : 420;
    stars = [];
    const add = (x, y, near) => {
      if (x < 0 || x > width || y < 0 || y > height) return;
      const big = next() < 0.07;
      const depth = near ? 0.55 + next() * 0.45 : 0.15 + next() * 0.6;
      stars.push({
        x, y, dx: 0, dy: 0, depth,
        size: (big ? 1.3 + next() * 0.9 : 0.45 + next() * 0.8) * (0.75 + depth * 0.35),
        alpha: big ? 0.75 + next() * 0.25 : 0.3 + next() * 0.55,
        color: COLORS[Math.floor(next() * COLORS.length)],
      });
    };
    for (let i = 0; i < count; i++) {
      if (next() < 0.64) {
        // Dust hugging the globe's outline, densest on the upper arc and
        // thinning with distance from the atmosphere.
        let angle = next() * Math.PI * 2;
        if (Math.cos(angle) < 0 && next() < 0.55) angle = Math.PI - angle; // favour the top half
        const gap = 6 + Math.pow(next(), 2.3) * Math.min(190, r * 0.85);
        add(cx + Math.sin(angle) * (r + gap), cy - Math.cos(angle) * (r + gap), true);
      } else {
        // Open sky, kept off the globe and thinned behind the headline.
        const x = next() * width, y = next() * height;
        const keep = behindCopy(x, y) ? next() < 0.2 : true;
        if (keep && Math.hypot(x - cx, y - cy) > r + 4) add(x, y, false);
      }
    }
    draw();
  }

  function draw() {
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    for (const star of stars) {
      context.globalAlpha = star.alpha;
      context.fillStyle = star.color;
      context.beginPath();
      context.arc(star.x + star.dx + shiftX * star.depth, star.y + star.dy + shiftY * star.depth, star.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function step() {
    frame = 0;
    let moving = false;
    const active = interactive() && pointer;
    aimX = active ? -((pointer.x / width) - 0.5) * 2 * PARALLAX : 0;
    aimY = active ? -((pointer.y / height) - 0.5) * 2 * PARALLAX * 0.6 : 0;
    shiftX += (aimX - shiftX) * PARALLAX_EASE;
    shiftY += (aimY - shiftY) * PARALLAX_EASE;
    if (Math.abs(aimX - shiftX) > 0.05 || Math.abs(aimY - shiftY) > 0.05) moving = true;
    else { shiftX = aimX; shiftY = aimY; }
    if (field) {
      field.style.setProperty('--px', `${shiftX.toFixed(2)}px`);
      field.style.setProperty('--py', `${shiftY.toFixed(2)}px`);
    }
    for (const star of stars) {
      let tx = 0, ty = 0;
      if (active) {
        const ox = star.x - pointer.x;
        const oy = star.y - pointer.y;
        const distance = Math.hypot(ox, oy);
        if (distance < RADIUS && distance > 0.01) {
          const strength = Math.pow(1 - distance / RADIUS, 1.6) * PUSH;
          const nx = ox / distance, ny = oy / distance;
          // Mostly outward, with a slight sideways curve around the pointer.
          tx = (nx - ny * 0.35) * strength;
          ty = (ny + nx * 0.35) * strength;
        }
      }
      star.dx += (tx - star.dx) * EASE;
      star.dy += (ty - star.dy) * EASE;
      if (Math.abs(tx - star.dx) > 0.05 || Math.abs(ty - star.dy) > 0.05) moving = true;
      else { star.dx = tx; star.dy = ty; }
    }
    draw();
    if (moving) schedule();
  }

  function schedule() {
    if (!frame && onScreen && !document.hidden) frame = requestAnimationFrame(step);
  }

  // Motion off, Day, or a hidden hero: settle immediately, no loop.
  function settle() {
    pointer = null;
    if (frame) { cancelAnimationFrame(frame); frame = 0; }
    for (const star of stars) { star.dx = 0; star.dy = 0; }
    shiftX = shiftY = aimX = aimY = 0;
    if (field) { field.style.removeProperty('--px'); field.style.removeProperty('--py'); }
    draw();
  }

  // In Day the canvas fades out through CSS; it is redrawn at rest for Night.
  function update() {
    if (root.dataset.motion === 'off' || root.dataset.theme === 'day' || !finePointer.matches) { settle(); return; }
    if (interactive()) { schedule(); return; }
    pointer = null;
    if (shiftX || shiftY || stars.some(star => star.dx || star.dy)) schedule(); else draw();
  }

  hero.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || !interactive()) return;
    const box = hero.getBoundingClientRect();
    pointer = { x: event.clientX - box.left, y: event.clientY - box.top };
    schedule();
  }, { passive: true });
  hero.addEventListener('pointerleave', () => { pointer = null; schedule(); }, { passive: true });

  new ResizeObserver(() => layout()).observe(hero);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      onScreen = entries[entries.length - 1].isIntersecting;
      if (!onScreen && frame) { cancelAnimationFrame(frame); frame = 0; }
      update();
    }).observe(hero);
  }
  new MutationObserver(update).observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-motion'] });
  document.addEventListener('visibilitychange', update);
  finePointer.addEventListener('change', update);
  layout();
})();
