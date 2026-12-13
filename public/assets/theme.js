// Day / Night theme controls (header switch; the hero globe calls
// window.portfolioTheme.choose()). Progressive enhancement: without JavaScript the
// site follows the browser colour preference through CSS.
// Preference: 'auto' (default), 'day' or 'night', stored separately from motion.
// Auto: Day from 06:00 to 17:59, Night from 18:00 to 05:59 on the visitor's clock.
// The inline script in each page's <head> applies the same rules before first paint.
(() => {
  const root = document.documentElement;
  const KEY = 'portfolio-theme';
  const COLORS = { day: '#f6f3ec', night: '#060914' };

  const stored = () => {
    try {
      const value = localStorage.getItem(KEY);
      return value === 'day' || value === 'night' || value === 'auto' ? value : null;
    } catch { return null; }
  };
  const save = value => { try { localStorage.setItem(KEY, value); } catch { /* storage may be blocked */ } };

  let pref = stored() || root.dataset.themePref || 'auto';
  const clockTheme = (date = new Date()) => {
    const hour = date.getHours();
    return hour >= 6 && hour < 18 ? 'day' : 'night';
  };
  const resolved = () => (pref === 'auto' ? clockTheme() : pref);

  const toggles = document.querySelectorAll('[data-theme-toggle]');
  const autos = document.querySelectorAll('[data-theme-auto]');
  const metas = document.querySelectorAll('meta[name="theme-color"]');

  let timer = 0;
  function scheduleBoundary() {
    clearTimeout(timer);
    if (pref !== 'auto') return;
    const now = new Date();
    const next = new Date(now);
    const hour = now.getHours();
    if (hour < 6) next.setHours(6, 0, 0, 0);
    else if (hour < 18) next.setHours(18, 0, 0, 0);
    else { next.setDate(next.getDate() + 1); next.setHours(6, 0, 0, 0); }
    timer = setTimeout(apply, Math.min(next - now + 250, 2147483000));
  }

  function apply() {
    const theme = resolved();
    if (root.dataset.theme !== theme) root.dataset.theme = theme;
    root.dataset.themePref = pref;
    const other = theme === 'day' ? 'Night' : 'Day';
    const current = theme === 'day' ? 'Day' : 'Night';
    for (const button of toggles) {
      button.setAttribute('aria-label', `Theme: ${current}${pref === 'auto' ? ' (Auto)' : ''}. Switch to ${other}`);
      button.title = `Switch to ${other}`;
    }
    for (const button of autos) {
      button.setAttribute('aria-pressed', String(pref === 'auto'));
      button.setAttribute('aria-label', pref === 'auto'
        ? `Auto theme is on: ${current} now. Day 06:00 to 17:59, Night 18:00 to 05:59`
        : 'Use Auto theme: Day 06:00 to 17:59, Night 18:00 to 05:59 on your clock');
    }
    for (const meta of metas) meta.setAttribute('content', COLORS[theme]);
    scheduleBoundary();
  }

  // One entry point for every control (header buttons and the globe drag).
  function choose(value) {
    pref = value === 'day' || value === 'night' ? value : 'auto';
    save(pref);
    apply();
  }
  window.portfolioTheme = { choose, current: resolved, preference: () => pref };

  for (const button of toggles) {
    button.addEventListener('click', () => choose(resolved() === 'day' ? 'night' : 'day'));
  }
  for (const button of autos) {
    button.addEventListener('click', () => choose('auto'));
  }

  // Re-check when the visitor returns (timers sleep in background tabs) or
  // another tab changes the preference.
  const refresh = () => { pref = stored() || pref; apply(); };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  window.addEventListener('focus', refresh);
  window.addEventListener('pageshow', refresh);
  window.addEventListener('storage', event => { if (event.key === KEY || event.key === null) refresh(); });

  apply();
})();
