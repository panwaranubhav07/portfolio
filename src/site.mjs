const canonical = 'https://anubhavpanwar.netlify.app';
const github = 'https://github.com/panwaranubhav07';
const linkedin = 'https://www.linkedin.com/in/anubhav-panwar-/';
const email = 'mailto:panwaranubhav07@gmail.com';

const bio = [
  ['Legal & Legal AI', 'My law and cyber law background informs my work with Outlier on legal AI evaluation, citation checks, source grounding, and reasoning review.'],
  ['Journalism', 'Research, fact-checking, and clear writing are part of how I verify information and turn it into something people can use.'],
  ['Software Engineering & QA', 'I worked in software engineering at HCLTech and reviewed coding solutions, test cases, and benchmark evidence for Turing.'],
  ['Video Annotation', 'At Turing, I worked on frame-by-frame annotation, object tracking, and visual label quality for computer-vision datasets.'],
];

const experience = [
  ['Turing', 'Software & Benchmark QA and Video Annotation', 'Reviewed coding tasks, reference outputs, and test evidence. Worked on frame-by-frame visual annotation and object tracking.'],
  ['HCLTech', 'Software Engineer', 'Reviewed and debugged application code, investigated functional issues, and considered regression risks.'],
  ['Outlier', 'Legal AI Evaluation', 'Reviewed legal-domain model responses for citation reliability, reasoning quality, and unsupported claims.'],
  ['Alignerr', 'GenAI Security Evaluation', 'Reviewed AI application behavior around access boundaries, sensitive information handling, and agent actions.'],
];

const escape = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);

const pathFor = project => '/work/' + project.slug + '/';
const arrow = '<span class="external-arrow" aria-hidden="true"></span>';
const logo = '<img src="/assets/mark.svg" width="34" height="34" alt=""><span>Anubhav Panwar</span>';
const description = 'Anubhav Panwar works across AI evaluation, software engineering and QA, legal AI, journalism, and video annotation. Explore projects and test evidence.';

function page({ title, summary, path, body, isHome = false, workPage = false }) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="dark">
  <meta name="theme-color" content="#080a14">
  <meta name="description" content="${escape(summary)}">
  <meta property="og:title" content="${escape(title)}">
  <meta property="og:description" content="${escape(summary)}">
  <meta property="og:url" content="${canonical + path}">
  <meta property="og:type" content="${isHome ? 'website' : 'article'}">
  <link rel="canonical" href="${canonical + path}">
  <link rel="icon" href="/assets/mark.svg" type="image/svg+xml">
  <link rel="stylesheet" href="/assets/site.css">
  <script src="/assets/motion.js" defer></script>
  <title>${escape(title)}</title>
</head>
<body>
  <a class="skip" href="#main">Skip to content</a>
  <header class="site-header">
    <div class="nav-wrap">
      <a class="brand" href="/">${logo}</a>
      <nav aria-label="Main navigation">
        <a href="/#about">About</a>
        <a href="${isHome ? '#projects' : '/work/'}"${workPage ? ' aria-current="page"' : ''}>Projects</a>
        <a href="/#experience" class="nav-experience">Experience</a>
        <a href="/#contact" class="nav-contact">Contact</a>
      </nav>
      <a class="header-link" href="${github}">GitHub ${arrow}</a>
    </div>
  </header>
  <main id="main" tabindex="-1">${body}</main>
  <footer class="wrap site-footer">
    <a class="brand" href="/">${logo}</a>
    <div class="footer-links">
      <a href="${linkedin}">LinkedIn ${arrow}</a>
      <a href="${github}/portfolio">Website source ${arrow}</a>
    </div>
  </footer>
</body>
</html>`;
}

function sectionHeading(id, title, lead = '') {
  return `<div class="section-heading">
    <h2 id="${id}">${title}</h2>
    ${lead ? '<p>' + lead + '</p>' : ''}
  </div>`;
}

function media(image, eager = false) {
  if (!image) return '';
  return `<figure class="project-image">
    <img src="${escape(image.src)}" alt="${escape(image.alt)}" width="${image.width}" height="${image.height}" decoding="async"${eager ? '' : ' loading="lazy"'}>
    <figcaption>${escape(image.caption)}</figcaption>
  </figure>`;
}

function actionLinks(project) {
  return project.links.map(({ label, url }) =>
    `<a class="text-link" href="${escape(url)}">${escape(label)} ${arrow}</a>`).join('');
}

function chips(project) {
  return `<div class="project-labels"><span>${escape(project.category)}</span><span class="project-status">${escape(project.status)}</span></div>`;
}

function card(project, mode = 'compact') {
  const visual = mode === 'featured' && (project.image
    ? media(project.image)
    : project.signal && `<div class="project-signal"><strong>${escape(project.signal[0])}</strong><p>${escape(project.signal[1])}</p></div>`);
  return `<article class="project-card ${mode}" data-reveal>
    ${visual || ''}
    <div class="project-content">
      ${chips(project)}
      <h3><a href="${pathFor(project)}">${escape(project.title)}</a></h3>
      <p>${escape(project.summary)}</p>
      <div class="project-actions">
        <a class="text-link case-link" href="${pathFor(project)}">Read case study <span aria-hidden="true">→</span></a>
        ${actionLinks(project)}
      </div>
    </div>
  </article>`;
}

function home(projects) {
  const featured = projects.filter(project => project.featured);
  const other = projects.filter(project => !project.featured);
  return page({
    title: 'Anubhav Panwar — AI Evaluation & Software QA Specialist',
    summary: description,
    path: '/',
    isHome: true,
    body: `
      <section class="hero" aria-labelledby="hero-title">
        <div class="sky" aria-hidden="true">
          <div class="stars stars-near"></div>
          <div class="stars stars-far"></div>
          <div class="horizon"></div>
          <div class="orbit orbit-one"></div>
          <div class="orbit orbit-two"></div>
          <div class="meteor"></div>
        </div>
        <div class="wrap hero-inner">
          <p class="hero-name"><span></span>Anubhav Panwar</p>
          <h1 id="hero-title">AI Evaluation <span>&amp; Software QA</span><span class="sr-only"> Specialist</span></h1>
          <p class="hero-copy">I build and test software, evaluate AI outputs, and document the evidence behind each result.</p>
          <div class="hero-actions">
            <a class="button button-primary" href="#projects">Explore projects <span aria-hidden="true">↓</span></a>
            <a class="button button-secondary" href="#about">About me</a>
          </div>
        </div>
        <button class="motion-toggle" type="button" hidden>Pause motion</button>
      </section>
      <section id="about" class="wrap section bio" aria-labelledby="about-title">
        <div class="bio-intro" data-reveal>
          ${sectionHeading('about-title', 'About me')}
          <p>I’m Anubhav Panwar. My work combines software engineering, AI evaluation, legal research, journalism, and video annotation. Across those areas, I focus on checking facts against source material and leaving a record someone else can review.</p>
        </div>
        <div id="skills" class="bio-grid">${bio.map(([title, text]) =>
          `<article class="bio-item" data-reveal><h3>${escape(title)}</h3><p>${escape(text)}</p></article>`).join('')}</div>
      </section>
      <section id="projects" class="wrap section" aria-labelledby="projects-title">
        <div data-reveal>${sectionHeading('projects-title', 'Projects', 'Demos, source code, and case studies from my work.')}</div>
        <div class="featured-grid">${featured.map(project => card(project, 'featured')).join('')}</div>
        <h3 class="subheading">More projects</h3>
        <div class="project-grid">${other.map(project => card(project)).join('')}</div>
        <a class="button button-secondary all-projects" href="/work/">View project index <span aria-hidden="true">→</span></a>
      </section>
      <section id="experience" class="wrap section experience" aria-labelledby="experience-title">
        <div data-reveal>${sectionHeading('experience-title', 'Experience')}</div>
        <div>${experience.map(([company, role, text]) =>
          `<article class="role" data-reveal><p>${escape(company)}</p><div><h3>${escape(role)}</h3><p>${escape(text)}</p></div></article>`).join('')}</div>
      </section>
      <section id="contact" class="wrap section contact" aria-labelledby="contact-title">
        <div data-reveal>
          ${sectionHeading('contact-title', 'Get in touch', 'I’m based in India and work with remote teams.')}
          <div class="hero-actions">
            <a class="button button-primary" href="${email}">Email me ${arrow}</a>
            <a class="button button-secondary" href="${linkedin}">LinkedIn ${arrow}</a>
          </div>
        </div>
      </section>`,
  });
}

function workIndex(projects) {
  return page({
    title: 'Projects — Anubhav Panwar',
    summary: 'Browse case studies, live demos, GitHub repositories, and earlier prototypes by Anubhav Panwar.',
    path: '/work/',
    workPage: true,
    body: `<section class="wrap inner-page" aria-labelledby="index-title">
      <a class="back-link" href="/">← Home</a>
      <h1 id="index-title">Projects</h1>
      <p class="lede">Case studies, test evidence, demos, and earlier prototypes.</p>
      <div class="project-grid index-grid">${projects.map(project => card(project)).join('')}</div>
    </section>`,
  });
}

function caseStudy(project) {
  return page({
    title: project.title + ' — Anubhav Panwar',
    summary: project.summary,
    path: pathFor(project),
    body: `<article class="wrap inner-page case-study">
      <a class="back-link" href="/work/">← All projects</a>
      ${chips(project)}
      <h1>${escape(project.title)}</h1>
      <p class="lede">${escape(project.summary)}</p>
      ${project.links.length ? '<div class="project-actions case-actions">' + actionLinks(project) + '</div>' : ''}
      ${media(project.image, true)}
      <div class="case-details">
        ${[['Problem', project.problem], ['Approach', project.approach], ['Outcome', project.outcome], ['Scope', project.scope]].map(([title, text]) =>
          `<section><h2>${title}</h2><p>${escape(text)}</p></section>`).join('')}
        <ul class="stack" aria-label="Tools and methods">${project.stack.map(item =>
          `<li>${escape(item)}</li>`).join('')}</ul>
      </div>
    </article>`,
  });
}

export function renderSite(projects) {
  return new Map([
    ['', home(projects)],
    ['work', workIndex(projects)],
    ...projects.map(project => ['work/' + project.slug, caseStudy(project)]),
  ]);
}
