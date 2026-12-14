// Orbital hero (homepage only): a WebGL Earth horizon with atmosphere and sun.
//
// Geometry: Earth's projected diameter D = --earth-k x hero width. Its centre
// is at (width / 2, hero bottom + D / 4), so the top quarter shows as a wide
// arc whose apex is centred. CSS reserves exactly that space, so the canvas,
// the static fallback image and the drag band always agree.
//
// Lighting: the site-wide light value from theme.js (0 Night, .5 Twilight,
// 1 Day) sets the sun position, the light direction, the atmosphere colour,
// city lights, the local star fade and the colour the Earth fades into.
// Dragging the Earth sideways, or the arrow keys on it, turns the surface and
// moves that shared light, so the whole site changes with it. theme.js decides
// what happens on release (Auto: linger, then return to local time; a manual
// grade: settle on the nearest grade).
//
// Textures: NASA Blue Marble (June 2004) and Black Marble (2016), plus an
// original cloud map; see tools/earth/prepare-assets.py. If WebGL or a texture
// is unavailable, the static render (.earth-fallback) stays in place.
(() => {
  const hero = document.querySelector('.hero-orbital');
  const canvas = hero && hero.querySelector('.earth-canvas');
  const hit = hero && hero.querySelector('.earth-hit');
  if (!hero || !canvas || !hit) return;
  const root = document.documentElement;
  const light = window.portfolioLight;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const coarse = window.matchMedia('(pointer: coarse)');
  const still = () => root.dataset.motion === 'off' || reduce.matches;
  const GRADE_VALUES = [0, 0.5, 1];
  const NAMES = { 0: 'Night', 0.5: 'Twilight', 1: 'Day' };
  const lightValue = () => (light ? light.value() : (root.dataset.theme === 'day' ? 1 : root.dataset.theme === 'twilight' ? 0.5 : 0));
  const lightTarget = () => (light ? light.target() : lightValue());

  const DRAG_DAY = 2.4;        // day change per hero width of drag
  const DRAG_TURN = 1.1;       // radians of rotation per hero width of drag
  const KEY_TURN = 0.22;       // radians per arrow key (one grade)
  const SPIN = (Math.PI * 2) / 1200000;  // one turn in twenty minutes
  const START = -0.62;         // longitude offset: Africa, Europe and India face the viewer

  const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

  // Critically damped follower: no overshoot, no jump.
  function spring(value) {
    return {
      value, target: value, vel: 0, omega: 12,
      step(dt) {
        const x = this.value - this.target;
        if (Math.abs(x) < 1e-4 && Math.abs(this.vel) < 1e-4) { this.value = this.target; this.vel = 0; return false; }
        const w = this.omega, e = Math.exp(-w * dt), k = this.vel + w * x;
        this.value = this.target + (x + k * dt) * e;
        this.vel = (this.vel - w * k * dt) * e;
        return true;
      },
      jump(v) { this.value = this.target = v; this.vel = 0; },
    };
  }

  const turn = spring(0);      // drag and keyboard rotation
  let spin = 0;
  let drag = null;

  // Move the shared light; theme.js animates it and repaints the whole site.
  function setLight(value, omega) {
    if (light) light.preview(clamp(value), omega);
    describe();
    wake();
  }
  function releaseLight() {
    if (light) light.release();
  }

  // Any change of the shared light (drag, header, Auto) redraws the Earth.
  window.addEventListener('portfolio:light', () => { describe(); wake(); });

  /* ---------- Pointer ---------- */

  hit.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    if (drag) { cancelDrag(); return; }            // a second finger: let the browser pinch
    drag = {
      id: event.pointerId, type: event.pointerType, x: event.clientX, y: event.clientY, active: false,
      width: hero.clientWidth || 1, day: lightTarget(), turn: turn.target,
    };
    if (event.pointerType === 'mouse') {
      event.preventDefault();
      try { hit.setPointerCapture(event.pointerId); } catch { /* ignore */ }
    }
  });

  hit.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (!drag.active) {
      if (drag.type === 'mouse') { if (Math.abs(dx) < 4) return; }
      else {
        if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
        if (Math.abs(dy) >= Math.abs(dx)) { drag = null; return; }   // vertical: the page scrolls
      }
      drag.active = true;
      hero.classList.add('is-dragging');
      try { hit.setPointerCapture(event.pointerId); } catch { /* pointer gone */ }
    }
    const u = dx / drag.width;
    turn.target = drag.turn - u * DRAG_TURN;
    turn.omega = 22;
    setLight(drag.day + u * DRAG_DAY, 22);
  });

  function finishDrag(event) {
    if (!drag || (event && event.pointerId !== drag.id)) return;
    const was = drag; drag = null;
    hero.classList.remove('is-dragging');
    if (!was.active) return;
    turn.omega = 14;                              // short, gentle settle
    releaseLight();
  }
  function cancelDrag() {
    if (!drag) return;
    const was = drag; drag = null;
    hero.classList.remove('is-dragging');
    if (!was.active) return;
    turn.target = was.turn; turn.omega = 10;
    setLight(was.day, 10);
    releaseLight();
  }
  hit.addEventListener('pointerup', finishDrag);
  hit.addEventListener('pointercancel', cancelDrag);
  hit.addEventListener('lostpointercapture', event => { if (drag && drag.active && event.pointerId === drag.id) finishDrag(event); });
  window.addEventListener('blur', cancelDrag);

  // The Earth answers the pointer slowly (a slight turn); the silhouette stays put.
  // Hover affects the sky only (sky.js); the Earth turns through drag and keys.

  /* ---------- Keyboard: the Earth is a slider ---------- */

  hit.tabIndex = 0;
  hit.setAttribute('role', 'slider');
  hit.setAttribute('aria-valuemin', '0');
  hit.setAttribute('aria-valuemax', '100');
  hit.setAttribute('aria-describedby', 'globe-help');

  let described = '';
  function describe() {
    const v = lightTarget();
    const nearest = GRADE_VALUES.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));
    const text = NAMES[nearest] + (light && light.previewing() && light.mode() === 'auto' ? ' (preview)' : '');
    if (text === described) return;
    described = text;
    hit.setAttribute('aria-valuenow', String(Math.round(v * 100)));
    hit.setAttribute('aria-valuetext', text);
  }

  // Left and Right step one grade (Night, Twilight, Day) and turn the Earth.
  hit.addEventListener('keydown', event => {
    const now = lightTarget();
    let next = now, dir = 0;
    switch (event.key) {
      case 'ArrowRight': case 'ArrowUp': case 'PageUp':
        next = GRADE_VALUES.find(g => g > now + 0.01) ?? 1; dir = 1; break;
      case 'ArrowLeft': case 'ArrowDown': case 'PageDown':
        next = [...GRADE_VALUES].reverse().find(g => g < now - 0.01) ?? 0; dir = -1; break;
      case 'Home': next = 0; dir = -1; break;
      case 'End': next = 1; dir = 1; break;
      case 'Escape': if (light && light.previewing()) { event.preventDefault(); light.choose(light.mode()); } return;
      default: return;
    }
    event.preventDefault();
    turn.target -= dir * KEY_TURN; turn.omega = 9;
    setLight(next, 9);
    releaseLight();
  });

  /* ---------- Renderer ---------- */

  let wake = () => {};
  describe();

  // Without a working renderer the static image stays, and the Earth is not
  // offered as a control (the cue is hidden by CSS until .has-earth is set).
  function disable() {
    for (const name of ['role', 'tabindex', 'aria-valuemin', 'aria-valuemax', 'aria-valuenow', 'aria-valuetext', 'aria-describedby']) hit.removeAttribute(name);
    hit.style.pointerEvents = 'none';
    cancelDrag();
  }

  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
  if (!gl) { disable(); return; }

  const VERT = 'attribute vec2 aPos; void main() { gl_Position = vec4(aPos, 0.0, 1.0); }';
  const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 uSize;     // hero size, CSS px
uniform float uScale;   // device px per CSS px
uniform vec2 uC;        // sphere centre, CSS px, y down
uniform float uR;       // sphere radius, CSS px
uniform float uRot;     // longitude offset
uniform float uDay;     // 0 night, .5 twilight, 1 day
uniform vec2 uSun;      // sun centre, CSS px
uniform float uSunR;    // sun radius, CSS px
uniform vec3 uL;        // direction to the sun: x right, y up, z toward the viewer
uniform vec3 uBg;       // colour of the next section
uniform vec2 uFade;     // y where the fade into the next section starts and ends
uniform float uAtmo;    // atmosphere thickness, radius units
uniform float uCloud;   // cloud drift
uniform sampler2D tDay;
uniform sampler2D tLights;
uniform sampler2D tClouds;

const float PI = 3.141592653589793;
// The globe leans toward the viewer so the visible cap shows the tropics to
// mid-northern latitudes rather than the pole.
const vec3 NORTH = vec3(0.0, 0.819, -0.574);
const vec3 EAST = vec3(1.0, 0.0, 0.0);
const vec3 FRONT = vec3(0.0, 0.574, 0.819);

float maxc(vec3 v) { return max(v.r, max(v.g, v.b)); }

void main() {
  vec2 p = vec2(gl_FragCoord.x / uScale, uSize.y - gl_FragCoord.y / uScale);
  vec2 q = (p - uC) / uR;
  float r = length(q);
  float px = 1.0 / uR;
  float dawn = 1.0 - abs(2.0 * uDay - 1.0);
  float dayAmt = smoothstep(0.5, 1.0, uDay);
  float sunUp = smoothstep(0.2, 0.55, uDay);
  float sx = (p.x - uSun.x) / uR;
  float spread = mix(0.05, 0.9, smoothstep(0.32, 1.0, uDay));
  float near = exp(-(sx * sx) / (spread * spread));

  vec3 earth = vec3(0.0);
  float cover = clamp((1.0 - r) / px + 0.5, 0.0, 1.0);
  if (cover > 0.0) {
    float z = sqrt(max(0.0, 1.0 - r * r));
    vec3 n = vec3(q.x, -q.y, z);
    float lat = asin(clamp(dot(n, NORTH), -1.0, 1.0));
    float lon = atan(dot(n, EAST), dot(n, FRONT)) + uRot;
    vec2 uv = vec2(lon / (2.0 * PI) + 0.5, 0.5 - lat / PI);
    vec3 src = texture2D(tDay, uv).rgb;
    vec3 albedo = src * src;
    float water = smoothstep(0.015, 0.09, src.b - max(src.r, src.g * 0.9));
    float cloud = texture2D(tClouds, uv + vec2(uCloud, 0.0)).r;
    float shadow = texture2D(tClouds, uv + vec2(uCloud + 0.0014, 0.001)).r;
    float city = texture2D(tLights, uv).r;

    float ndl = dot(n, uL);
    float lit = smoothstep(-0.05, 0.25, ndl) * mix(near, 1.0, dayAmt) * sunUp;
    float diffuse = max(ndl, 0.0);
    float cAmt = smoothstep(0.05, 0.7, cloud) * 0.9;

    vec3 ground = albedo * (1.0 - 0.45 * shadow * (1.0 - cAmt));
    ground *= mix(vec3(1.0), vec3(0.62, 0.78, 1.0), water * 0.55);
    vec3 halfV = normalize(uL + vec3(0.0, 0.0, 1.0));
    float spec = pow(max(dot(n, halfV), 0.0), 60.0) * water * (1.0 - cAmt);
    vec3 dayCol = ground * (0.3 + 1.7 * diffuse) + vec3(1.0, 0.9, 0.78) * spec * 0.45;
    vec3 cloudCol = vec3(0.93, 0.95, 1.0) * (0.16 + 1.15 * diffuse);
    dayCol = mix(dayCol, cloudCol, cAmt);

    vec3 nightCol = albedo * vec3(0.06, 0.09, 0.19) + vec3(0.006, 0.011, 0.026);
    nightCol = mix(nightCol, vec3(0.030, 0.040, 0.068), cAmt * 0.8);
    // City lights: subtle, and gone once the land is lit.
    nightCol += vec3(1.0, 0.68, 0.36) * pow(city, 1.6) * 1.0 * (1.0 - cAmt * 0.8);
    vec3 c = mix(nightCol, dayCol, lit);

    // Twilight: warm light along the terminator, strongest on cloud edges.
    float band = exp(-pow((ndl - 0.03) / 0.07, 2.0)) * dawn * mix(0.35, 1.0, near) * sunUp;
    c += vec3(1.0, 0.50, 0.24) * band * (0.06 + 0.38 * cAmt);

    float haze = pow(1.0 - z, 4.0);
    vec3 hazeCol = mix(vec3(0.10, 0.24, 0.72), vec3(0.58, 0.76, 1.0), dayAmt);
    hazeCol = mix(hazeCol, vec3(1.0, 0.62, 0.36), dawn * near);
    c += hazeCol * haze * (0.07 + 0.6 * lit + 0.45 * dawn * near * sunUp);

    c = c / (1.0 + c * 0.2);
    earth = sqrt(c);
  }

  // Atmosphere: a thin glowing edge with a soft falloff into space.
  // Outside the limb the glow falls off into space; inside it fades out within
  // a few pixels so it never washes over the surface.
  float h = r > 1.0 ? r - 1.0 : (1.0 - r) * 4.0;
  float core = exp(-h / uAtmo);
  float wide = exp(-h / (uAtmo * 6.0));
  // Night: a thin cool-blue rim. Twilight: amber and peach, brightest near the
  // sun and fading along the arc into a plum haze. Day: soft pale blue.
  float cool = (1.0 - dayAmt) * (1.0 - 0.8 * dawn);
  vec3 glow = vec3(0.20, 0.42, 1.0) * (0.5 * core + 0.07 * wide) * cool;
  float warm = dawn * mix(0.3, 1.0, near) * mix(0.55, 1.0, sunUp);
  glow += (vec3(1.0, 0.74, 0.50) * (0.75 * core + 0.2 * wide) + vec3(1.0, 0.42, 0.18) * 0.2 * wide) * warm;
  glow += vec3(0.42, 0.20, 0.36) * 0.16 * wide * dawn;
  glow += vec3(0.62, 0.80, 1.0) * (0.85 * core + 0.4 * wide) * dayAmt;
  glow += vec3(0.30, 0.50, 0.92) * exp(-max(r - 1.0, 0.0) / 0.11) * step(1.0, r) * dayAmt * 0.32;
  glow *= 1.0 - cover * 0.5;

  // The sun, hidden by the Earth until it crests the limb.
  float sd = length(p - uSun);
  float disc = clamp(uSunR - sd + 0.5, 0.0, 1.0) * (1.0 - cover);
  float halo = exp(-sd / (uSunR * mix(2.2, 3.2, dayAmt)));
  float corona = exp(-sd / (uSunR * mix(8.0, 11.0, dayAmt)));
  float bloom = exp(-max(sd - uSunR, 0.0) / (uSunR * 0.7)) * (1.0 - cover);
  vec3 sunTint = mix(vec3(1.0, 0.98, 0.93), vec3(1.0, 0.82, 0.58), dawn * 0.7);
  vec3 sun = sunTint * (disc * 2.0 + bloom * 0.9);
  sun += mix(vec3(1.0, 0.86, 0.62), vec3(1.0, 0.66, 0.40), dawn * 0.6) * (halo * 0.55 + corona * 0.12) * (1.0 - cover * 0.75);
  sun *= sunUp;

  vec3 add = glow + sun;
  float a = clamp(cover + maxc(add) * (1.0 - cover), 0.0, 1.0);
  vec3 rgb = min(earth * cover + add, vec3(a));

  float f = smoothstep(uFade.x, uFade.y, p.y);
  rgb = mix(rgb, uBg, f);
  a = mix(a, 1.0, f);
  gl_FragColor = vec4(rgb, a);
}`;

  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    return shader;
  }

  let program;
  const loc = {};
  try {
    program = gl.createProgram();
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  } catch { disable(); return; }
  gl.useProgram(program);
  for (const name of ['uSize', 'uScale', 'uC', 'uR', 'uRot', 'uDay', 'uSun', 'uSunR', 'uL', 'uBg', 'uFade', 'uAtmo', 'uCloud', 'tDay', 'tLights', 'tClouds']) {
    loc[name] = gl.getUniformLocation(program, name);
  }
  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(program, 'aPos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
  gl.uniform1i(loc.tDay, 0); gl.uniform1i(loc.tLights, 1); gl.uniform1i(loc.tClouds, 2);

  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  function texture(unit, image) {
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    gl.generateMipmap(gl.TEXTURE_2D);
  }
  const load = src => new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });

  // Geometry, refreshed on resize.
  let W = 0, H = 0, scale = 1, D = 0, cx = 0, cy = 0, bg = [0, 0, 0];
  function hexToRgb(value) {
    const m = /#([0-9a-f]{6})/i.exec(value || '');
    if (!m) return [0.024, 0.035, 0.078];
    const n = parseInt(m[1], 16);
    return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
  }
  function measure() {
    W = hero.clientWidth; H = hero.clientHeight;
    const style = getComputedStyle(hero);
    D = (parseFloat(style.getPropertyValue('--earth-k')) || 1.3) * W;
    cx = W / 2; cy = H + D / 4;
    bg = hexToRgb(style.getPropertyValue('--page-bg').trim());
    const ratio = Math.min(window.devicePixelRatio || 1, coarse.matches ? 1.5 : 2);
    const budget = coarse.matches ? 1.6e6 : 3.2e6;
    scale = Math.min(ratio, Math.sqrt(budget / Math.max(1, W * H)));
    canvas.width = Math.round(W * scale);
    canvas.height = Math.round(H * scale);
    gl.viewport(0, 0, canvas.width, canvas.height);
  }

  // Everything that depends on the light value, shared by the shader, CSS and sky.js.
  function lightFor(d) {
    const R = D / 2;
    const sunR = clamp(D * 0.0062, 6, 14);
    const sunX = Math.min(cx + D * 0.07, W * 0.66);
    const limbY = cy - Math.sqrt(Math.max(0, R * R - (sunX - cx) ** 2));
    const rise = -2.2 + 1.7 * smooth(0.2, 0.5, d) + 3.1 * smooth(0.5, 1, d);
    const sunY = limbY - rise * sunR;
    const N = [0.10, -0.35, -0.93], A = [0.12, 0.20, -0.97], B = [0.20, 0.66, 0.72];
    const t = d < 0.5 ? smooth(0, 0.5, d) : smooth(0.5, 1, d);
    const from = d < 0.5 ? N : A, to = d < 0.5 ? A : B;
    const L = from.map((v, i) => v + (to[i] - v) * t);
    const len = Math.hypot(...L);
    return { sunX, sunY, sunR, L: L.map(v => v / len) };
  }

  let lastState = '', drawnLight = -1;
  function draw() {
    const d = lightValue();
    drawnLight = d;
    // The fade matches the section below in every blend of the grades.
    const page = light && light.color('bg');
    if (page) bg = [page[0] / 255, page[1] / 255, page[2] / 255];
    else bg = hexToRgb(getComputedStyle(hero).getPropertyValue('--page-bg').trim());
    const sky = lightFor(d);
    gl.uniform2f(loc.uSize, W, H);
    gl.uniform1f(loc.uScale, scale);
    gl.uniform2f(loc.uC, cx, cy);
    gl.uniform1f(loc.uR, D / 2);
    gl.uniform1f(loc.uRot, START + spin + turn.value);
    gl.uniform1f(loc.uDay, d);
    gl.uniform2f(loc.uSun, sky.sunX, sky.sunY);
    gl.uniform1f(loc.uSunR, sky.sunR);
    gl.uniform3f(loc.uL, sky.L[0], sky.L[1], sky.L[2]);
    gl.uniform3f(loc.uBg, bg[0], bg[1], bg[2]);
    gl.uniform2f(loc.uFade, H - D * 0.125, H);
    gl.uniform1f(loc.uAtmo, clamp(D * 0.0055, 4, 13) / (D / 2));
    gl.uniform1f(loc.uCloud, spin * -0.012);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    // Share the sun position with sky.js (local star fade).
    const state = d.toFixed(3);
    if (state !== lastState) {
      lastState = state;
      hero.dispatchEvent(new CustomEvent('orbit:light', { detail: { day: d, sunX: sky.sunX, sunY: sky.sunY } }));
    }
  }

  let ready = false, visible = true, frame = 0, last = 0, lastDraw = 0, dirty = true;
  function tick(now) {
    frame = 0;
    if (!ready || !visible || document.hidden) { last = 0; return; }
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 1 / 60;
    last = now;
    const moving = turn.step(dt) || lightValue() !== drawnLight;
    const spinning = !still() && !drag;
    if (spinning) spin += dt * 1000 * SPIN;
    const due = spinning && now - lastDraw > (coarse.matches ? 66 : 40);
    if (moving || dirty || due) { draw(); lastDraw = now; dirty = false; }
    if (moving || spinning || drag) frame = requestAnimationFrame(tick);
  }
  wake = () => {
    dirty = true;
    if (!frame && ready && visible && !document.hidden) frame = requestAnimationFrame(tick);
  };

  function start() {
    const big = !coarse.matches && hero.clientWidth * Math.min(window.devicePixelRatio || 1, 2) > 1300 && gl.getParameter(gl.MAX_TEXTURE_SIZE) >= 4096;
    Promise.all([
      load(big ? '/assets/earth-day-4096.webp' : '/assets/earth-day-2048.webp'),
      load('/assets/earth-lights-2048.webp'),
      load('/assets/earth-clouds-2048.webp'),
    ]).then(([surface, lights, clouds]) => {
      texture(0, surface); texture(1, lights); texture(2, clouds);
      measure();
      ready = true;
      draw();
      requestAnimationFrame(() => hero.classList.add('has-earth'));
      new ResizeObserver(() => { measure(); wake(); }).observe(hero);
      wake();
    }).catch(disable);   // keep the static render
  }

  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    ready = false;
    hero.classList.remove('has-earth');
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      visible = entries[entries.length - 1].isIntersecting;
      if (visible) wake();
    }).observe(hero);
  }
  document.addEventListener('visibilitychange', () => wake());
  new MutationObserver(() => wake()).observe(root, { attributes: true, attributeFilter: ['data-motion'] });
  reduce.addEventListener('change', () => wake());
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });
})();
