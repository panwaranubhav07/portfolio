const toggle = document.querySelector('.motion-toggle');

if (toggle) {
  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.documentElement;
  let paused = false;

  try {
    paused = sessionStorage.getItem('portfolio-motion-paused') === 'true';
  } catch {
    // The toggle still works when browser storage is disabled.
  }

  function updateMotion() {
    const enabled = !preference.matches && !paused;
    root.dataset.motion = enabled ? 'on' : 'off';
    toggle.hidden = preference.matches;
    toggle.textContent = paused ? 'Resume motion' : 'Pause motion';
  }

  updateMotion();
  preference.addEventListener('change', updateMotion);
  toggle.addEventListener('click', () => {
    paused = !paused;
    try {
      sessionStorage.setItem('portfolio-motion-paused', String(paused));
    } catch {
      // Playback does not require permission to store preferences.
    }
    updateMotion();
  });

  if ('IntersectionObserver' in window && !preference.matches) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.dataset.reveal = 'shown';
          observer.unobserve(entry.target);
        }
      }
    }, { threshold: 0.05 });
    for (const element of document.querySelectorAll('[data-reveal]')) {
      if (element.getBoundingClientRect().top >= window.innerHeight) {
        element.dataset.reveal = 'waiting';
        observer.observe(element);
      }
    }
  }
}
