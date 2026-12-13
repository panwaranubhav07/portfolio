// Drag the hero globe to move between Night and Day (homepage only).
// Dragging sideways turns the Earth: the scene's --day value moves
// continuously Night -> dawn -> Day -> dusk -> Night, and the surface turns a
// little with the pointer. On release the scene settles to the nearer of Day
// and Night and that becomes the visitor's manual theme, exactly like the
// header switch. A click, a tiny movement, a vertical swipe, Escape, or a
// cancelled touch leaves the previous preference untouched.
// The header switch stays the keyboard and screen-reader route.
(() => {
  const hero = document.querySelector('.hero-orbital');
  const globe = hero && hero.querySelector('.globe');
  const map = hero && hero.querySelector('.globe-map');
  const themes = window.portfolioTheme;
  if (!globe || !map || !themes) return;
  const root = document.documentElement;

  const MOUSE_SLOP = 6;      // px before a mouse press becomes a drag
  const TOUCH_SLOP = 10;     // px before a touch counts as a horizontal drag
  const TURN = 0.85;         // globe widths of drag for Night -> Day
  const SURFACE = 0.3;       // how far the surface follows the pointer

  let drag = null;
  let surface = 0;           // surface offset in px, kept between drags

  const wrap = (value, period) => ((value % period) + period) % period;
  // Phase 0 = night, 1 = day, 2 = night again; --day follows a triangle wave.
  const dayAt = phase => 1 - Math.abs(wrap(phase, 2) - 1);

  function setSurface(width) {
    map.style.setProperty('--drag', `${-wrap(-surface, width * 2).toFixed(1)}px`);
  }

  function begin(event) {
    drag.active = true;
    hero.classList.add('is-dragging');
    try { globe.setPointerCapture(event.pointerId); } catch { /* pointer already gone */ }
  }

  function move(dx) {
    const day = dayAt(drag.phase + dx / (drag.width * TURN));
    drag.day = day;
    hero.style.setProperty('--day', day.toFixed(4));
    const scene = day >= 0.5 ? 'day' : 'night';
    if (hero.dataset.scene !== scene) hero.dataset.scene = scene;
    surface = drag.surface + dx * SURFACE;
    setSurface(drag.width);
  }

  function end(event, cancelled) {
    if (!drag || (event && event.pointerId !== drag.id)) return;
    const finished = drag;
    drag = null;
    if (!finished.active) return;
    // Removing the live value and applying the theme in the same frame lets
    // the scene ease from where it was released (instantly with motion off).
    hero.classList.remove('is-dragging');
    hero.style.removeProperty('--day');
    delete hero.dataset.scene;
    if (!cancelled) themes.choose(finished.day >= 0.5 ? 'day' : 'night');
  }

  globe.addEventListener('pointerdown', event => {
    if (event.button !== 0 || drag) return;
    drag = {
      id: event.pointerId, type: event.pointerType, x: event.clientX, y: event.clientY,
      active: false, width: globe.getBoundingClientRect().width,
      phase: root.dataset.theme === 'day' ? 1 : 0, day: null, surface,
    };
    if (event.pointerType === 'mouse') {
      event.preventDefault();
      try { globe.setPointerCapture(event.pointerId); } catch { /* ignore */ }
    }
  });

  globe.addEventListener('pointermove', event => {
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
      begin(event);
    }
    move(dx);
  });

  globe.addEventListener('pointerup', event => end(event, false));
  globe.addEventListener('pointercancel', event => end(event, true));
  globe.addEventListener('lostpointercapture', event => { if (drag && drag.active) end(event, true); });
  window.addEventListener('keydown', event => { if (event.key === 'Escape' && drag) end(null, true); });
  window.addEventListener('blur', () => { if (drag) end(null, true); });
})();
