// Interactive star layer for the Night hero (homepage only).
// A modest set of seeded stars, concentrated around the globe's outline, eases
// away from a mouse pointer and settles back when it leaves. One
// requestAnimationFrame loop runs only while stars are moving, and only when
// the hero is on screen, the tab is visible, Night is active, motion is on, and
// the device has a fine hover pointer. Otherwise the stars are drawn once and
// stay still. Without this file the CSS star field and Earth remain.
(() => {
  const hero = document.querySelector('.hero-orbital');
  const canvas = hero && hero.querySelector('.sky-canvas');
  const earth = hero && hero.querySelector('.globe');
  if (!canvas || !earth || !canvas.getContext) return;
  const context = canvas.getContext('2d');
  const root = document.documentElement;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');

  const SEED = 20261213;
  const RADIUS = 150;      // px around the pointer that stars avoid
  const PUSH = 62;         // max displacement in px
  const EASE = 0.14;       // fraction of the remaining distance moved per frame
  const COLORS = ['#ffffff', '#e6ecff', '#cfe0ff', '#bfe9ff', '#ffe9c7'];

  let width = 0, height = 0, ratio = 1, stars = [];
  let pointer = null, frame = 0, onScreen = true;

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

    const next = random(SEED);
    const count = width < 640 ? 190 : width < 1100 ? 300 : 420;
    stars = [];
    const add = (x, y) => {
      if (x < 0 || x > width || y < 0 || y > height) return;
      const big = next() < 0.07;
      stars.push({
        x, y, dx: 0, dy: 0,
        size: big ? 1.3 + next() * 0.9 : 0.45 + next() * 0.8,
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
        add(cx + Math.sin(angle) * (r + gap), cy - Math.cos(angle) * (r + gap));
      } else {
        // Open sky, kept off the globe itself.
        const x = next() * width, y = next() * height;
        if (Math.hypot(x - cx, y - cy) > r + 4) add(x, y);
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
      context.arc(star.x + star.dx, star.y + star.dy, star.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function step() {
    frame = 0;
    let moving = false;
    const active = interactive() && pointer;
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
    draw();
  }

  // In Day the canvas fades out through CSS; it is redrawn at rest for Night.
  function update() {
    if (root.dataset.motion === 'off' || root.dataset.theme === 'day' || !finePointer.matches) { settle(); return; }
    if (interactive()) { schedule(); return; }
    pointer = null;
    if (stars.some(star => star.dx || star.dy)) schedule(); else draw();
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
