// Renders every page of the portfolio from the three data files:
// src/profile.json, src/journey.json and src/projects.json.

const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pathFor = project => '/work/' + project.slug + '/';
const ext = '<span class="ext" aria-hidden="true">↗</span>';

const icons = {
  github: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path fill="currentColor" d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.53-1.33-1.28-1.69-1.28-1.69-1.05-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.25.45-2.28 1.18-3.08-.12-.29-.51-1.46.11-3.04 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.62 1.58.23 2.75.11 3.04.74.8 1.18 1.83 1.18 3.08 0 4.41-2.69 5.38-5.25 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z"/></svg>',
  linkedin: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path fill="currentColor" d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.86 0-2.14 1.45-2.14 2.94v5.67H9.34V9h3.42v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13ZM7.12 20.45H3.56V9h3.56v11.45ZM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0Z"/></svg>',
  mail: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" d="M3 5.5h18v13H3zM3.5 6l8.5 7 8.5-7"/></svg>',
  sun: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="4.2" fill="currentColor"/><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6"/></svg>',
  moon: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path fill="currentColor" d="M20.2 14.6A8.6 8.6 0 0 1 9.4 3.8a8.6 8.6 0 1 0 10.8 10.8Z"/></svg>',
  pin: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path fill="none" stroke="currentColor" stroke-width="1.8" d="M12 21s-6.5-6.1-6.5-11a6.5 6.5 0 0 1 13 0c0 4.9-6.5 11-6.5 11Z"/><circle cx="12" cy="10" r="2.3" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>',
};

const linkTypeLabel = { demo: 'Demo', github: 'GitHub', 'case-study': 'Case study' };

function formatDate(value) {
  if (value === 'present') return 'Present';
  const [year, month] = value.split('-');
  return month ? MONTHS[Number(month) - 1] + ' ' + year : year;
}

function dateRange(entry) {
  const time = value => value === 'present'
    ? 'Present'
    : `<time datetime="${esc(value)}">${esc(formatDate(value))}</time>`;
  return time(entry.start) + ' – ' + time(entry.end);
}

const yearOf = value => value === 'present' ? Infinity : Number(value.slice(0, 4));
const sortKey = entry => entry.start.length === 4 ? entry.start + '-00' : entry.start;

/* ---------- Page frame ---------- */

// Runs before the stylesheet so the first paint already uses the right theme.
// Auto = Day from 06:00 to 17:59 and Night from 18:00 to 05:59 on the visitor's clock.
// public/assets/theme.js keeps the same rules for the controls and live updates.
const themeBoot = `(function(){var d=document.documentElement,p='auto';d.classList.add('js');try{p=localStorage.getItem('portfolio-theme')||'auto'}catch(e){}if(p!=='day'&&p!=='night')p='auto';var h=new Date().getHours();d.dataset.themePref=p;d.dataset.theme=p==='auto'?(h>=6&&h<18?'day':'night'):p})();`;

function page(site, { title, description, path, body, current = '', image = '/assets/og.png', type = 'website', robots = '', scripts = [] }) {
  const url = site.profile.siteUrl + path;
  return `<!doctype html>
<html lang="en" data-motion="on">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <script>${themeBoot}</script>
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  ${robots ? `<meta name="robots" content="${robots}">` : `<link rel="canonical" href="${url}">`}
  <meta name="color-scheme" content="dark light">
  <meta name="theme-color" content="#060914" media="(prefers-color-scheme: dark)">
  <meta name="theme-color" content="#f6f3ec" media="(prefers-color-scheme: light)">
  <meta property="og:site_name" content="${esc(site.profile.name)}">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${url}">
  <meta property="og:type" content="${type}">
  <meta property="og:image" content="${site.profile.siteUrl + image}">
  <meta property="og:image:alt" content="${esc(site.profile.name)} — ${esc(site.profile.headline)}">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="/assets/mark.svg" type="image/svg+xml">
  <link rel="preload" href="/assets/spacegrotesk.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="/assets/site.css">
  <link rel="stylesheet" href="/assets/stars.css">
  <script src="/assets/theme.js" defer></script>
  <script src="/assets/motion.js" defer></script>${scripts.map(src => `\n  <script src="${src}" defer></script>`).join('')}
</head>
<body>
  <a class="skip" href="#main">Skip to content</a>
  ${header(site, current)}
  <main id="main" tabindex="-1">${body}</main>
  ${footer(site)}
</body>
</html>`;
}

function header(site, current) {
  const { profile } = site;
  const nav = [['About', '/#about'], ['Journey', '/#journey'], ['Projects', '/#projects'], ['Contact', '/#contact']];
  return `<header class="site-header">
    <div class="nav-wrap">
      <a class="brand" href="/" aria-label="${esc(profile.name)} — home"><img src="/assets/mark.svg" width="30" height="30" alt=""><span>${esc(profile.name)}</span></a>
      <nav class="main-nav" aria-label="Main">
        ${nav.map(([label, href]) => `<a href="${href}"${current === label ? ' aria-current="page"' : ''}>${label}</a>`).join('')}
      </nav>
      <div class="header-tools">
        <div class="social">
          <a href="${profile.github}" aria-label="GitHub profile">${icons.github}<span class="social-label">GitHub</span></a>
          <a href="${profile.linkedin}" aria-label="LinkedIn profile">${icons.linkedin}<span class="social-label">LinkedIn</span></a>
        </div>
        ${themeSwitch}
      </div>
    </div>
  </header>`;
}

// One click flips Day and Night; Auto hands the choice back to the visitor's clock.
// Visible state comes from CSS on html[data-theme], so it is right on first paint.
const themeSwitch = `<div class="theme-switch" role="group" aria-label="Colour theme">
          <button class="theme-toggle" type="button" data-theme-toggle aria-label="Switch colour theme">
            <span class="theme-icon theme-icon-night">${icons.moon}</span><span class="theme-icon theme-icon-day">${icons.sun}</span>
            <span class="theme-name"><span class="theme-name-night">Night</span><span class="theme-name-day">Day</span></span>
          </button>
          <button class="theme-auto" type="button" data-theme-auto aria-pressed="false" title="Auto: Day from 06:00 to 17:59, Night from 18:00 to 05:59 on your clock">Auto</button>
        </div>`;

function footer(site) {
  const { profile } = site;
  return `<footer class="site-footer">
    <div class="wrap footer-inner">
      <p>© 2026 ${esc(profile.name)} · ${esc(profile.location)}</p>
      <div class="footer-links">
        <a href="/work/">All projects</a>
        <a href="${profile.github}/portfolio">Website source ${ext}</a>
      </div>
    </div>
  </footer>`;
}

/* ---------- Hero variants ---------- */

function heroActions(projectsHref = '#projects') {
  return `<div class="hero-actions">
    <a class="button button-primary" href="${projectsHref}">Explore Projects <span aria-hidden="true">→</span></a>
    <a class="button button-ghost" href="#contact">Contact Me</a>
  </div>`;
}

// "AI Evaluation & Software QA Specialist" → two balanced lines on wide screens.
const headlineLines = text => {
  const index = text.indexOf('& ');
  if (index < 0) return esc(text);
  return `<span class="ht-line">${esc(text.slice(0, index + 1))}</span> <span class="ht-line">${esc(text.slice(index + 2))}</span>`;
};

const motionToggle = `<button class="motion-toggle" type="button" aria-pressed="false" hidden>
  <span class="motion-icon" aria-hidden="true"></span><span class="motion-text">Pause motion</span>
</button>`;

// Night and Day share one scene. A single value, --day (0 = night, 1 = day),
// drives the sky, stars, sun, and Earth lighting. public/assets/globe.js draws
// the Earth on a canvas and turns it on drag or arrow keys; without it the CSS
// globe below stays in place. The copy comes first in the markup, so narrow
// screens show the headline and actions before the visual.
function heroOrbital(site) {
  const { profile } = site;
  return `<section class="hero hero-orbital" aria-labelledby="hero-title">
    <div class="sky" aria-hidden="true">
      <div class="sky-night"></div><div class="sky-day"></div>
      <div class="starfield"><div class="stars s1"></div><div class="stars s2"></div><div class="stars s3"></div></div>
      <div class="twinkles"><i></i><i></i><i></i><i></i><i></i><i></i></div>
      <canvas class="sky-canvas" width="0" height="0"></canvas>
    </div>
    <div class="wrap hero-layout">
      <div class="hero-inner">
        <h1 id="hero-title">
          <span class="hero-name"><span class="pulse" aria-hidden="true"></span>${esc(profile.name)}</span>
          <span class="hero-title">${headlineLines(profile.headline)}</span>
        </h1>
        <p class="hero-copy">${esc(profile.supporting)}</p>
        ${heroActions()}
      </div>
      <div class="globe-stage">
        <div class="globe-wrap">
          <div class="globe-halo" aria-hidden="true"></div>
          <div class="globe-dawn" aria-hidden="true"></div>
          <div class="orbit" aria-hidden="true"><span class="orbit-x"><span class="orbit-y"><span class="orbit-body"></span></span></span></div>
          <div class="sun" aria-hidden="true"><span class="sun-corona"></span><span class="sun-glow"></span><span class="sun-core"></span></div>
          <div class="globe" aria-hidden="true">
            <div class="globe-map"></div>
            <div class="globe-tint"></div>
            <div class="globe-light"></div>
            <div class="globe-shade"></div>
            <div class="globe-atmo"></div>
          </div>
          <div class="globe-rim" aria-hidden="true"></div>
          <div class="globe-hit" aria-label="Earth: drag to move between Night and Day"></div>
        </div>
        <p class="globe-cue" id="globe-cue"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" d="M4.5 13.5a8 4.6 0 0 0 15 0M16.6 16.2l2.9-2.7 1 3.8"/><path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" d="M7.5 9.5a8 4.6 0 0 1 9 0" opacity=".45"/></svg><span>Drag to rotate</span><span class="visually-hidden">. With the keyboard, focus the Earth and use the left and right arrow keys. In Auto mode the preview returns to your local time.</span></p>
      </div>
    </div>
    ${motionToggle}
  </section>`;
}

function heroEditorial(site, project) {
  const { profile } = site;
  const image = project.images[0];
  return `<section class="hero hero-editorial" aria-labelledby="hero-title">
    <div class="sky sky-quiet" aria-hidden="true">
      <div class="starfield"><div class="stars s1"></div><div class="stars s2"></div></div>
    </div>
    <div class="wrap editorial-grid">
      <div class="editorial-copy">
        <h1 id="hero-title">
          <span class="hero-name"><span class="pulse" aria-hidden="true"></span>${esc(profile.name)}</span>
          <span class="hero-title">${headlineLines(profile.headline)}</span>
        </h1>
        <p class="hero-copy">${esc(profile.supporting)}</p>
        ${heroActions('/#projects')}
      </div>
      <figure class="editorial-shot">
        <a href="${pathFor(project)}" class="shot-frame">
          <img src="${esc(image.src)}" alt="${esc(image.alt)}" width="${image.width}" height="${image.height}" fetchpriority="high">
        </a>
        <figcaption><strong>${esc(project.title)}.</strong> ${esc(image.caption)}</figcaption>
      </figure>
    </div>
    ${motionToggle}
  </section>`;
}

/* ---------- Homepage sections ---------- */

function sectionHead(id, kicker, title, lead = '') {
  return `<div class="section-head" data-reveal>
    <p class="kicker">${kicker}</p>
    <h2 id="${id}">${title}</h2>
    ${lead ? `<p class="lead">${lead}</p>` : ''}
  </div>`;
}

function about(site) {
  const { profile } = site;
  return `<section id="about" class="section about" aria-labelledby="about-title">
    <div class="wrap">
      ${sectionHead('about-title', '01 · About', 'Evidence first, across law, language, and software')}
      <div class="about-body" data-reveal>
        ${profile.about.map(text => `<p>${esc(text)}</p>`).join('')}
      </div>
      <div class="domain-grid">
        ${profile.domains.map((domain, index) => `<article class="domain-card" data-reveal>
          <span class="domain-index" aria-hidden="true">0${index + 1}</span>
          <h3>${esc(domain.title)}</h3>
          <p>${esc(domain.text)}</p>
          ${domain.where.length ? `<ul class="domain-where" aria-label="Related experience">${domain.where.map(item => `<li>${esc(item)}</li>`).join('')}</ul>` : ''}
        </article>`).join('')}
      </div>
    </div>
  </section>`;
}

function journeyEntry(entry, withOrg = true) {
  const kind = entry.kind === 'work' ? '' : `<span class="j-kind">${entry.kind === 'education' ? 'Education' : 'Freelance'}</span>`;
  return `<p class="j-dates">${dateRange(entry)}${kind}</p>
      <h4 class="j-role">${esc(entry.role)}</h4>
      ${withOrg ? `<p class="j-org">${esc(entry.organization)}</p>` : ''}
      <p class="j-summary">${esc(entry.summary)}</p>
      ${entry.link ? `<a class="j-link" href="${esc(entry.link.href)}">${esc(entry.link.label)} <span aria-hidden="true">→</span></a>` : ''}`;
}

function journeyCards(entries) {
  const groups = [];
  for (const entry of entries) {
    const existing = groups.find(group => group.organization === entry.organization && entry.organization !== 'Freelance');
    if (existing) existing.entries.push(entry);
    else groups.push({ organization: entry.organization, entries: [entry] });
  }
  return groups.map(group => group.entries.length === 1
    ? `<article class="j-card" id="j-${group.entries[0].id}" data-kind="${group.entries[0].kind}" data-reveal>${journeyEntry(group.entries[0])}</article>`
    : `<article class="j-card j-group" data-reveal>
        <p class="j-group-org">${esc(group.organization)} <span>${group.entries.length} assignments</span></p>
        <ol>${group.entries.map(entry => `<li id="j-${entry.id}">${journeyEntry(entry, false)}</li>`).join('')}</ol>
      </article>`).join('');
}

function journey(site) {
  const { entries, years, earlierBefore } = site.journey;
  const sorted = [...entries].sort((a, b) => sortKey(a).localeCompare(sortKey(b)));
  const blocks = [];
  const earlier = sorted.filter(entry => yearOf(entry.start) < earlierBefore);
  if (earlier.length) {
    const first = Math.min(...earlier.map(entry => yearOf(entry.start)));
    blocks.push({ id: 'earlier', label: first + '–' + (earlierBefore - 1), note: 'Earlier background', cards: earlier, markers: [], ongoing: [] });
  }
  for (const year of years) {
    const cards = sorted.filter(entry => yearOf(entry.start) === year);
    const markers = sorted.filter(entry => yearOf(entry.end) === year && yearOf(entry.start) !== year);
    const ongoing = sorted.filter(entry => yearOf(entry.start) < year && yearOf(entry.end) > year);
    blocks.push({ id: String(year), label: String(year), note: '', cards, markers, ongoing });
  }
  const marker = entry => `<li><span class="m-dot" aria-hidden="true"></span><span>${entry.kind === 'education' ? 'Completed' : 'Concluded'}: <a href="#j-${entry.id}">${esc(entry.role)}</a>${entry.kind === 'education' ? '' : ', ' + esc(entry.organization)} <span class="m-date">(${esc(formatDate(entry.end))})</span></span></li>`;
  return `<section id="journey" class="section journey" aria-labelledby="journey-title">
    <div class="wrap">
      ${sectionHead('journey-title', '02 · Journey', 'My Journey', 'Roles and study from my résumé, placed in the year each one began. Many of these ran in parallel, so each card keeps its full date range.')}
      <div class="timeline">
        ${blocks.map(block => `<section class="j-year${block.id === 'earlier' ? ' j-earlier' : ''}" aria-labelledby="y-${block.id}">
          <div class="j-rail"><div class="j-rail-inner">
            <h3 id="y-${block.id}" class="j-year-label"><span class="j-node" aria-hidden="true"></span>${block.label}</h3>
            ${block.note ? `<p class="j-year-note">${block.note}</p>` : ''}
          </div></div>
          <div class="j-content">
            ${block.markers.length || block.ongoing.length ? `<div class="j-context" data-reveal>
              ${block.markers.length ? `<ul class="j-markers">${block.markers.map(marker).join('')}</ul>` : ''}
              ${block.ongoing.length ? `<p class="j-ongoing"><span>Continuing:</span> ${block.ongoing.map(entry => `<a href="#j-${entry.id}">${esc(entry.kind === 'work' ? entry.organization : entry.role)}</a>`).join('')}</p>` : ''}
            </div>` : ''}
            ${block.cards.length ? `<div class="j-cards">${journeyCards(block.cards)}</div>` : ''}
          </div>
        </section>`).join('')}
      </div>
    </div>
  </section>`;
}

function chips(project) {
  return `<p class="chips"><span class="chip">${esc(project.category)}</span><span class="chip chip-status">${esc(project.status)}</span></p>`;
}

function linkList(project, className = 'link-list') {
  if (!project.links.length) return '';
  return `<ul class="${className}" aria-label="Project links">${project.links.map(link =>
    `<li><a class="link-pill" data-type="${link.type}" href="${esc(link.url)}"><span class="link-type">${linkTypeLabel[link.type]}</span>${esc(link.label)} ${ext}</a></li>`).join('')}</ul>`;
}

function figure(image, { eager = false, className = 'shot' } = {}) {
  return `<figure class="${className}${image.narrow ? ' is-narrow' : ''}">
    <img src="${esc(image.src)}" alt="${esc(image.alt)}" width="${image.width}" height="${image.height}" decoding="async"${eager ? '' : ' loading="lazy"'}>
    <figcaption>${esc(image.caption)}</figcaption>
  </figure>`;
}

function evidenceTable(table) {
  return `<figure class="evidence-table">
    <div class="table-scroll" tabindex="0" role="region" aria-label="${esc(table.caption)}">
      <table>
        <thead><tr>${table.columns.map(column => `<th scope="col">${esc(column)}</th>`).join('')}</tr></thead>
        <tbody>${table.rows.map(row => `<tr${row.highlight ? ' class="is-missing"' : ''}>${row.cells.map(cell => `<td>${esc(cell)}</td>`).join('')}</tr>`).join('')}</tbody>
      </table>
    </div>
    <figcaption>${esc(table.caption)}</figcaption>
  </figure>`;
}

function featuredVisual(project) {
  if (project.images?.length) return figure(project.images[0]);
  if (project.evidenceTable) return evidenceTable(project.evidenceTable);
  return '';
}

function featuredCard(project, index) {
  return `<article class="feature-card${index % 2 ? ' is-flipped' : ''}" data-reveal>
    <div class="feature-visual">${featuredVisual(project)}</div>
    <div class="feature-body">
      ${chips(project)}
      <h3><a href="${pathFor(project)}">${esc(project.title)}</a></h3>
      <p>${esc(project.summary)}</p>
      ${project.signal ? `<p class="signal"><strong>${esc(project.signal.value)}</strong> <span>${esc(project.signal.label)}</span></p>` : ''}
      <div class="feature-actions">
        <a class="button button-primary button-small" href="${pathFor(project)}">Read case study <span aria-hidden="true">→</span></a>
      </div>
      ${linkList(project)}
    </div>
  </article>`;
}

// Scan order: title, category and status, summary, case study, then any demo
// or source links.
function projectCard(project) {
  return `<article class="project-card" data-reveal>
    <h3><a href="${pathFor(project)}">${esc(project.title)}</a></h3>
    ${chips(project)}
    <p>${esc(project.summary)}</p>
    <div class="card-foot">
      <a class="text-link" href="${pathFor(project)}">Read case study <span aria-hidden="true">→</span></a>
      ${linkList(project, 'link-list link-list-compact')}
    </div>
  </article>`;
}

function projectsSection(site) {
  const featured = site.projects.filter(project => project.featured);
  const rest = site.projects.filter(project => !project.featured);
  return `<section id="projects" class="section projects" aria-labelledby="projects-title">
    <div class="wrap">
      ${sectionHead('projects-title', '03 · Projects', 'Featured Projects', 'Three projects with live demos, public source, and test evidence you can inspect. Every result is stated with its scope.')}
      <div class="feature-list">${featured.map(featuredCard).join('')}</div>
      <div class="catalog-head" data-reveal>
        <h3 id="catalog-title">All projects</h3>
        <a class="text-link" href="/work/">Open the project index <span aria-hidden="true">→</span></a>
      </div>
      <div class="project-grid" aria-labelledby="catalog-title">${rest.map(projectCard).join('')}</div>
    </div>
  </section>`;
}

function skills(site) {
  return `<section id="skills" class="section skills" aria-labelledby="skills-title">
    <div class="wrap">
      ${sectionHead('skills-title', '04 · Skills', 'Skills & tools', 'Grouped by how I use them in review and testing work.')}
      <div class="skill-grid">
        ${site.profile.skills.map(group => `<article class="skill-group" data-reveal>
          <h3>${esc(group.title)}</h3>
          <ul>${group.items.map(item => `<li>${esc(item)}</li>`).join('')}</ul>
        </article>`).join('')}
      </div>
    </div>
  </section>`;
}

function education(site) {
  const { profile } = site;
  return `<section id="education" class="section education" aria-labelledby="education-title">
    <div class="wrap">
      ${sectionHead('education-title', '05 · Education', 'Education & certifications')}
      <div class="edu-layout">
        <ol class="edu-list">
          ${profile.education.map(item => `<li data-reveal>
            <p class="edu-dates">${esc(item.dates)}</p>
            <h3>${esc(item.degree)}</h3>
            <p>${esc(item.institution)}</p>
          </li>`).join('')}
        </ol>
        <div class="cert-box" data-reveal>
          <h3>Certifications</h3>
          <ul>${profile.certifications.map(item => `<li>${esc(item)}</li>`).join('')}</ul>
        </div>
      </div>
    </div>
  </section>`;
}

function contact(site) {
  const { profile } = site;
  return `<section id="contact" class="section contact" aria-labelledby="contact-title">
    <div class="wrap contact-inner" data-reveal>
      <p class="kicker">06 · Contact</p>
      <h2 id="contact-title">Let’s talk about evaluation, QA, or Legal AI work</h2>
      <p class="lead">I work with remote teams from ${esc(profile.location)}. Email is the quickest way to reach me.</p>
      <ul class="contact-list">
        <li><a class="contact-link" href="mailto:${esc(profile.email)}">${icons.mail}<span><small>Email</small>${esc(profile.email)}</span></a></li>
        <li><a class="contact-link" href="${profile.linkedin}">${icons.linkedin}<span><small>LinkedIn</small>in/anubhav-panwar-</span></a></li>
        <li><a class="contact-link" href="${profile.github}">${icons.github}<span><small>GitHub</small>panwaranubhav07</span></a></li>
        <li><p class="contact-link is-static">${icons.pin}<span><small>Location</small>${esc(profile.location)}</span></p></li>
      </ul>
    </div>
  </section>`;
}

function home(site) {
  return page(site, {
    title: `${site.profile.name} — ${site.profile.headline}`,
    description: site.profile.description,
    path: '/',
    body: heroOrbital(site) + about(site) + journey(site) + projectsSection(site) + skills(site) + education(site) + contact(site),
    scripts: ['/assets/sky.js', '/assets/globe.js'],
  });
}

/* ---------- Project index and case studies ---------- */

function workIndex(site) {
  return page(site, {
    title: `Projects — ${site.profile.name}`,
    description: `Case studies, live demos, GitHub source, and research by ${site.profile.name}: software QA, AI coding-agent evaluation, GenAI security, and Legal AI.`,
    path: '/work/',
    current: 'Projects',
    body: `<section class="wrap inner-page" aria-labelledby="index-title">
      <a class="back-link" href="/">← Home</a>
      <p class="kicker">Project index</p>
      <h1 id="index-title">Projects</h1>
      <p class="lead">${site.projects.length} projects, from evidence-backed QA labs to earlier prototypes. Each one has its own case-study page.</p>
      <div class="project-grid index-grid">${site.projects.map(projectCard).join('')}</div>
    </section>`,
  });
}

function caseSections(project) {
  const order = project.featured
    ? [['Problem', 'problem'], ['My contribution', 'contribution'], ['What I tested', 'tested'], ['Evidence', 'evidence'], ['Outcome', 'outcome'], ['Scope', 'scope']]
    : [['Problem', 'problem'], ['Approach', 'approach'], ['Outcome', 'outcome'], ['Scope', 'scope']];
  return order.filter(([, key]) => project[key]).map(([title, key]) => {
    const value = project[key];
    const paragraphs = Array.isArray(value) ? value : [value];
    let extra = '';
    if (key === 'evidence') {
      extra = (project.evidenceTable ? evidenceTable(project.evidenceTable) : '')
        + (project.images || []).map((image, index) => figure(image, { eager: index === 0 })).join('');
    }
    if (key === 'tested' && project.testList) {
      extra = `<ul class="test-list">${project.testList.map(item => `<li>${esc(item)}</li>`).join('')}</ul>`;
    }
    return `<section class="case-section">
      <h2>${title}</h2>
      ${paragraphs.map(text => `<p>${esc(text)}</p>`).join('')}
      ${extra}
    </section>`;
  }).join('');
}

function caseStudy(site, project, index) {
  const previous = site.projects[(index - 1 + site.projects.length) % site.projects.length];
  const next = site.projects[(index + 1) % site.projects.length];
  const ogImage = project.images?.[0]?.og || '/assets/og.png';
  return page(site, {
    title: `${project.title} — ${site.profile.name}`,
    description: project.summary,
    path: pathFor(project),
    current: 'Projects',
    type: 'article',
    image: ogImage,
    body: `<article class="wrap inner-page case-study" aria-labelledby="case-title">
      <a class="back-link" href="/work/">← All projects</a>
      <header class="case-header">
        ${chips(project)}
        <h1 id="case-title">${esc(project.title)}</h1>
        <p class="lead">${esc(project.summary)}</p>
        ${linkList(project, 'link-list link-list-large')}
      </header>
      <div class="case-layout">
        <div class="case-main">${caseSections(project)}</div>
        <aside class="case-aside" aria-label="Project facts">
          <dl>
            <div><dt>Status</dt><dd>${esc(project.status)}</dd></div>
            <div><dt>Category</dt><dd>${esc(project.category)}</dd></div>
            <div><dt>Tools &amp; methods</dt><dd><ul class="stack">${project.stack.map(item => `<li>${esc(item)}</li>`).join('')}</ul></dd></div>
          </dl>
        </aside>
      </div>
      <nav class="case-nav" aria-label="More projects">
        <a href="${pathFor(previous)}"><small>Previous</small>${esc(previous.title)}</a>
        <a href="${pathFor(next)}"><small>Next</small>${esc(next.title)}</a>
      </nav>
    </article>`,
  });
}

export function renderSite(site) {
  return new Map([
    ['', home(site)],
    ['work', workIndex(site)],
    ...site.projects.map((project, index) => ['work/' + project.slug, caseStudy(site, project, index)]),
  ]);
}

export function renderNotFound(site) {
  return page(site, {
    title: `Page not found — ${site.profile.name}`,
    description: 'This page does not exist.',
    path: '/404.html',
    robots: 'noindex',
    body: `<section class="wrap inner-page not-found" aria-labelledby="nf-title">
      <p class="kicker">404</p>
      <h1 id="nf-title">This page drifted out of orbit</h1>
      <p class="lead">The address may have changed. Try the homepage or the project index.</p>
      <div class="hero-actions"><a class="button button-primary" href="/">Go to the homepage</a><a class="button button-ghost" href="/work/">Browse projects</a></div>
    </section>`,
  });
}

// Local-only comparison pages. src/serve.mjs renders these on request;
// src/build.mjs never writes them to dist/.
export function renderDevPages(site) {
  const qaLab = site.projects.find(project => project.slug === 'returns-refunds-qa-lab');
  const notice = `<div class="dev-notice" role="note"><strong>Local comparison:</strong> Editorial hero direction. This page is not part of the production build. <a href="/">Back to the Orbital design</a></div>`;
  return new Map([
    ['hero-options', page(site, {
      title: `Hero option: Editorial — ${site.profile.name}`,
      description: 'Local comparison page for the Editorial hero direction.',
      path: '/hero-options/',
      robots: 'noindex, nofollow',
      body: notice + heroEditorial(site, qaLab) + about(site),
    })],
  ]);
}
