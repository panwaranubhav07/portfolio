// Shared lighting state for the whole site: one value, light, from 0 (Night)
// through 0.5 (Twilight) to 1 (Day). It drives the site palette (CSS custom
// properties on <html>), the hero sky, the Earth, the sun, the atmosphere,
// city lights and the stars. Three inputs change it:
//   A. The hero Earth (globe.js): drag or arrow keys call preview() / release().
//   B. The header control: Day, Twilight, Night or Auto (choose()).
//   C. Auto: the visitor's local clock.
// The mode ('auto', 'day', 'twilight' or 'night') is saved on this device.
// Auto: Twilight 05:00-06:59 and 17:00-18:59, Day 07:00-16:59, Night 19:00-04:59.
// The inline script in each page's <head> applies the same rules before first
// paint, and CSS holds the three palettes (html[data-theme]), so the page is
// right without this file. This file reads those palettes from hidden probes
// and blends them while the light moves.
(() => {
  const root = document.documentElement;
  const KEY = 'portfolio-theme';
  const GRADES = { night: 0, twilight: 0.5, day: 1 };
  const NAMES = { night: 'Night', twilight: 'Twilight', day: 'Day' };
  const RETURN_AFTER = 2600;   // ms an Auto preview lingers after release
  const SETTLE = 7;            // rad/s for header changes and returns (about 0.7 s)
  const SNAP = 11;             // rad/s for the short settle after a manual drag
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  // Every colour that differs between the grades. CSS defines each one per grade.
  const TOKENS = [
    'bg', 'bg-raise', 'surface', 'surface-2', 'line', 'line-soft', 'line-strong',
    'text', 'text-soft', 'muted', 'subtle', 'accent', 'accent-2', 'focus',
    'header-bg', 'header-line', 'tint', 'tint-2', 'tint-3', 'ghost-line', 'ghost-bg',
    'grad-a', 'grad-b', 'grad-c', 'heading-a', 'heading-b', 'btn-a', 'btn-b', 'btn-text', 'btn-glow',
    'card-glow', 'card-shade', 'toggle-bg', 'toggle-icon', 'table-bg',
    'danger', 'danger-bg', 'danger-text', 'selection-bg', 'selection-text',
    'hero-text', 'hero-text-soft', 'hero-accent', 'hero-btn-a', 'hero-btn-b', 'hero-btn-text', 'hero-glow',
    'hero-heading-a', 'hero-heading-b', 'hero-chip',
    'sky-top', 'sky-mid', 'sky-low', 'sky-glow-a', 'sky-glow-b', 'sky-hush',
  ];
  // Text-like colours switch over a narrow span in the middle of a blend. A
  // mid-tone background still reads with near-white or near-black text, so
  // text stays legible for all but a moment of a Twilight <-> Day change.
  const SHARP = new Set(['text', 'text-soft', 'muted', 'subtle', 'heading-a', 'heading-b', 'btn-text', 'selection-text', 'danger-text', 'accent', 'accent-2', 'focus']);

  const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
  const smooth = t => t * t * (3 - 2 * t);
  const gradeOf = v => (v < 0.25 ? 'night' : v > 0.75 ? 'day' : 'twilight');

  /* ---------- Mode and clock ---------- */

  const stored = () => {
    try {
      const value = localStorage.getItem(KEY);
      return value in GRADES || value === 'auto' ? value : null;
    } catch { return null; }
  };
  const save = value => { try { localStorage.setItem(KEY, value); } catch { /* storage may be blocked */ } };

  let pref = stored() || root.dataset.themePref || 'auto';
  const clockGrade = (date = new Date()) => {
    const hour = date.getHours();
    if (hour >= 7 && hour < 17) return 'day';
    if ((hour >= 5 && hour < 7) || (hour >= 17 && hour < 19)) return 'twilight';
    return 'night';
  };
  const baseGrade = () => (pref === 'auto' ? clockGrade() : pref);

  /* ---------- Palettes, read from CSS ---------- */

  function parse(text) {
    const value = text.trim();
    let m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(value);
    if (m) {
      const n = parseInt(m[1], 16);
      return [n >> 16 & 255, n >> 8 & 255, n & 255, m[2] ? parseInt(m[2], 16) / 255 : 1];
    }
    m = /^rgba?\(([^)]+)\)$/i.exec(value);
    if (m) {
      const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
      return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
    }
    if (value === 'transparent') return [0, 0, 0, 0];
    return null;
  }

  let palettes = null;
  function readPalettes() {
    const host = document.createElement('div');
    host.hidden = true;
    for (const grade of Object.keys(GRADES)) {
      const probe = document.createElement('div');
      probe.className = 'grade-probe';
      probe.dataset.palette = grade;
      host.appendChild(probe);
    }
    document.body.appendChild(host);
    const out = {};
    for (const probe of host.children) {
      const style = getComputedStyle(probe);
      const colours = {};
      for (const name of TOKENS) {
        const rgba = parse(style.getPropertyValue(`--${name}`));
        if (rgba) colours[name] = rgba;
      }
      out[probe.dataset.palette] = colours;
    }
    host.remove();
    palettes = out;
  }

  // Colour of a token at light v: night -> twilight over 0-0.5, twilight -> day over 0.5-1.
  function mix(name, v) {
    const lo = v <= 0.5 ? palettes.night : palettes.twilight;
    const hi = v <= 0.5 ? palettes.twilight : palettes.day;
    const a = lo && lo[name], b = hi && hi[name];
    if (!a || !b) return null;
    let t = v <= 0.5 ? v / 0.5 : (v - 0.5) / 0.5;
    t = SHARP.has(name) ? smooth(clamp((t - 0.44) / 0.12)) : smooth(t);
    return a.map((x, i) => x + (b[i] - x) * t);
  }
  const css = c => {
    const rgb = `${Math.round(c[0])} ${Math.round(c[1])} ${Math.round(c[2])}`;
    return c[3] >= 0.999 ? `rgb(${rgb})` : `rgb(${rgb} / ${c[3].toFixed(3)})`;
  };

  /* ---------- The light value ---------- */

  const buttons = document.querySelectorAll('.theme-switch [data-grade]');
  const metas = document.querySelectorAll('meta[name="theme-color"]');
  let value = GRADES[baseGrade()];
  let target = value, vel = 0, omega = SETTLE;
  let previewing = false, holding = false, returnTimer = 0, frame = 0, last = 0;
  let painted = -1;

  function paint() {
    if (painted >= 0 && Math.abs(value - painted) < 0.0015 && value !== target) return;
    painted = value;
    const grade = gradeOf(value);
    if (root.dataset.theme !== grade) root.dataset.theme = grade;
    root.style.setProperty('--light', value.toFixed(4));
    if (palettes) {
      // At a grade the CSS palette is exact, so the inline overrides go.
      const exact = Object.values(GRADES).some(g => Math.abs(g - value) < 0.001);
      for (const name of TOKENS) {
        if (exact) { root.style.removeProperty(`--${name}`); continue; }
        const c = mix(name, value);
        if (c) root.style.setProperty(`--${name}`, css(c));
      }
      const bg = mix('bg', value);
      if (bg) for (const meta of metas) meta.setAttribute('content', css(bg));
    }
    window.dispatchEvent(new CustomEvent('portfolio:light', { detail: { value, grade } }));
  }

  function step(now) {
    frame = 0;
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 1 / 60;
    last = now;
    const x = value - target;
    if (Math.abs(x) < 5e-4 && Math.abs(vel) < 5e-3) {
      value = target; vel = 0; last = 0;
      paint(); describe();
      return;
    }
    // Critically damped: no overshoot, so colours never swing past a grade.
    const e = Math.exp(-omega * dt), k = vel + omega * x;
    value = target + (x + k * dt) * e;
    vel = (vel - omega * k * dt) * e;
    paint();
    frame = requestAnimationFrame(step);
  }

  function aim(next, rate) {
    target = clamp(next);
    omega = rate;
    if (reduce.matches || document.hidden) {
      cancelAnimationFrame(frame); frame = 0;
      value = target; vel = 0; paint(); describe();
      return;
    }
    if (!frame) { last = 0; frame = requestAnimationFrame(step); }
  }

  /* ---------- Header control ---------- */

  // The pressed button is the mode; a marker shows the grade in effect.
  function describe() {
    root.dataset.themePref = pref;
    const effective = gradeOf(target);
    for (const button of buttons) {
      const grade = button.dataset.grade;
      button.setAttribute('aria-pressed', String(grade === pref));
      if (grade === 'auto') {
        button.title = `Auto: follows your local time (${NAMES[clockGrade()]} now)`;
      } else {
        button.toggleAttribute('data-effective', grade === effective);
        button.title = grade === effective && pref !== grade ? `${NAMES[grade]} (in effect)` : NAMES[grade];
      }
    }
    scheduleBoundary();
  }

  let boundary = 0;
  function scheduleBoundary() {
    clearTimeout(boundary);
    if (pref !== 'auto') return;
    const now = new Date();
    const next = new Date(now);
    const hour = [5, 7, 17, 19].find(h => h > now.getHours());
    if (hour === undefined) { next.setDate(next.getDate() + 1); next.setHours(5, 0, 0, 0); }
    else next.setHours(hour, 0, 0, 0);
    boundary = setTimeout(refresh, Math.min(next - now + 250, 2147483000));
  }

  // Header buttons: take effect at once, whatever the Earth is doing.
  function choose(mode) {
    pref = mode in GRADES ? mode : 'auto';
    save(pref);
    clearTimeout(returnTimer);
    previewing = false;
    aim(GRADES[baseGrade()], SETTLE);
    describe();
  }

  /* ---------- Earth input (globe.js) ---------- */

  // A drag or key moves the light directly; the whole site follows at once.
  function preview(next, rate = 22) {
    clearTimeout(returnTimer);
    previewing = true;
    holding = true;
    aim(next, rate);
    describe();
  }

  // The pointer is released or a key press is done. In Auto the preview lingers,
  // then eases back to local time. With a manual grade the light settles on the
  // nearest grade, which becomes the chosen one.
  function release() {
    holding = false;
    clearTimeout(returnTimer);
    if (!previewing) return;
    if (pref === 'auto') {
      returnTimer = setTimeout(() => {
        if (holding) return;
        previewing = false;
        aim(GRADES[clockGrade()], SETTLE);
        describe();
      }, RETURN_AFTER);
    } else {
      previewing = false;
      pref = gradeOf(target);
      save(pref);
      aim(GRADES[pref], SNAP);
      describe();
    }
  }

  function refresh() {
    const saved = stored();
    if (saved && saved !== pref) { choose(saved); return; }
    if (!previewing) aim(GRADES[baseGrade()], SETTLE);
    describe();
  }

  window.portfolioLight = {
    value: () => value,
    target: () => target,
    grade: () => gradeOf(value),
    mode: () => pref,
    previewing: () => previewing,
    color: name => (palettes ? mix(name, value) : null),
    preview, release, choose,
  };

  for (const button of buttons) button.addEventListener('click', () => choose(button.dataset.grade));

  // Re-check when the visitor returns (timers sleep in background tabs) or
  // another tab changes the mode.
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  window.addEventListener('pageshow', event => { if (event.persisted) refresh(); });
  window.addEventListener('storage', event => { if (event.key === KEY || event.key === null) refresh(); });

  readPalettes();
  paint();
  describe();
})();
