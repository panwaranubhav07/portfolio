// Progressive enhancement only: the site is complete without this file.
// 1. Pause Motion button for the hero sky (remembered on this device).
// 2. Gentle reveal for sections below the fold.
// 3. Cursor-following card highlight.
(() => {
  const root = document.documentElement;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const KEY = 'portfolio-motion';
  let paused = false;
  try { paused = localStorage.getItem(KEY) === 'paused'; } catch { /* storage may be blocked */ }

  const toggles = document.querySelectorAll('.motion-toggle');
  function apply() {
    root.dataset.motion = paused || reduce.matches ? 'off' : 'on';
    for (const button of toggles) {
      button.hidden = reduce.matches;
      button.setAttribute('aria-pressed', String(paused));
      button.querySelector('.motion-text').textContent = paused ? 'Play motion' : 'Pause motion';
    }
  }
  for (const button of toggles) {
    button.addEventListener('click', () => {
      paused = !paused;
      try { localStorage.setItem(KEY, paused ? 'paused' : 'playing'); } catch { /* ignore */ }
      apply();
    });
  }
  reduce.addEventListener('change', apply);
  apply();

  // 3. Faint cursor-following highlight on About, Journey and project cards: mouse
  //    only, and only while motion is on (CSS shows it on hover).
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  for (const card of document.querySelectorAll('.domain-card, .j-card, .project-card, .feature-card')) {
    card.addEventListener('pointermove', event => {
      if (event.pointerType !== 'mouse' || !finePointer.matches || root.dataset.motion === 'off') return;
      const box = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${Math.round(event.clientX - box.left)}px`);
      card.style.setProperty('--my', `${Math.round(event.clientY - box.top)}px`);
    }, { passive: true });
  }

  if (reduce.matches || !('IntersectionObserver' in window)) return;
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.dataset.reveal = 'shown';
      observer.unobserve(entry.target);
    }
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  for (const element of document.querySelectorAll('[data-reveal]')) {
    // Only hide what is still below the fold, so nothing visible ever flickers.
    if (element.getBoundingClientRect().top > window.innerHeight) {
      element.dataset.reveal = 'waiting';
      observer.observe(element);
    }
  }
  // Following an in-page link should never land on hidden content.
  window.addEventListener('hashchange', () => {
    for (const element of document.querySelectorAll('[data-reveal="waiting"]')) element.dataset.reveal = 'shown';
  });
})();
