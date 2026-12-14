// Progressive enhancement only: the site is complete without this file.
// 1. Motion follows the visitor's system setting only (prefers-reduced-motion).
//    Earlier versions had a site Pause button that saved 'portfolio-motion';
//    that saved value is removed so it can never freeze the hero again.
// 2. Gentle reveal for sections below the fold.
// 3. Cursor-following card highlight.
(() => {
  const root = document.documentElement;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  try { localStorage.removeItem('portfolio-motion'); } catch { /* storage may be blocked */ }

  const apply = () => { root.dataset.motion = reduce.matches ? 'off' : 'on'; };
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
