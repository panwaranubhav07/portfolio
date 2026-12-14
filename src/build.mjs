// Validates the content files and writes the static site to dist/.
//   node src/build.mjs
// Edit content in src/profile.json, src/journey.json and src/projects.json.

import { cp, mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { renderNotFound, renderSite } from './site.mjs';
import { starCss } from './stars.mjs';

export const root = fileURLToPath(new URL('../', import.meta.url));
const publicDir = join(root, 'public');

const PROJECT_STATUSES = new Set([
  'Live Demo', 'Read-only Demo', 'Public Source', 'Research Outline',
  'Earlier Case Study', 'Earlier Project', 'Prototype',
]);
const LINK_TYPES = new Set(['demo', 'github', 'case-study']);
const ENTRY_KINDS = new Set(['work', 'freelance', 'education']);

class ContentError extends Error {}

function fail(file, where, message) {
  throw new ContentError(`${file} → ${where}: ${message}`);
}

function text(value, file, where) {
  if (typeof value !== 'string' || !value.trim()) fail(file, where, 'must be non-empty text');
}

function textOrParagraphs(value, file, where) {
  if (Array.isArray(value)) {
    if (!value.length) fail(file, where, 'must not be an empty list');
    value.forEach((item, i) => text(item, file, `${where}[${i}]`));
  } else {
    text(value, file, where);
  }
}

function httpsUrl(value, file, where) {
  text(value, file, where);
  let url;
  try { url = new URL(value); } catch { fail(file, where, `"${value}" is not a valid URL`); }
  if (url.protocol !== 'https:') fail(file, where, `"${value}" must use https://`);
}

async function assetExists(src, file, where) {
  if (!/^\/assets\/[\w.-]+\.(?:webp|png|jpe?g|svg)$/.test(src)) fail(file, where, `"${src}" must look like /assets/name.webp`);
  try {
    if (!(await stat(join(publicDir, src))).isFile()) throw new Error();
  } catch { fail(file, where, `image file public${src} was not found`); }
}

async function validateImage(image, file, where) {
  text(image.src, file, where + '.src');
  await assetExists(image.src, file, where + '.src');
  text(image.alt, file, where + '.alt');
  text(image.caption, file, where + '.caption');
  for (const key of ['width', 'height']) {
    if (!Number.isInteger(image[key]) || image[key] <= 0) fail(file, `${where}.${key}`, 'must be a positive whole number');
  }
}

export async function validateProjects(projects, file = 'src/projects.json') {
  if (!Array.isArray(projects) || !projects.length) fail(file, 'root', 'must be a non-empty list of projects');
  const slugs = new Set();
  for (const [index, project] of projects.entries()) {
    const id = `project ${index + 1} (${project?.slug || 'no slug'})`;
    for (const key of ['slug', 'title', 'category', 'status', 'summary', 'outcome']) text(project[key], file, `${id}.${key}`);
    for (const key of ['problem', 'scope']) textOrParagraphs(project[key], file, `${id}.${key}`);
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(project.slug)) fail(file, `${id}.slug`, 'use lowercase letters, numbers, and single hyphens');
    if (slugs.has(project.slug)) fail(file, `${id}.slug`, `duplicate slug "${project.slug}"`);
    slugs.add(project.slug);
    if (!PROJECT_STATUSES.has(project.status)) fail(file, `${id}.status`, `unknown status "${project.status}". Use one of: ${[...PROJECT_STATUSES].join(', ')}`);
    if (project.featured) {
      for (const key of ['contribution', 'tested', 'evidence']) textOrParagraphs(project[key], file, `${id}.${key}`);
    } else {
      textOrParagraphs(project.approach, file, `${id}.approach`);
    }
    if (!Array.isArray(project.stack) || !project.stack.length) fail(file, `${id}.stack`, 'must list at least one tool or method');
    project.stack.forEach((item, i) => text(item, file, `${id}.stack[${i}]`));
    if (!Array.isArray(project.links)) fail(file, `${id}.links`, 'must be a list (use [] when there are no links)');
    for (const [i, link] of project.links.entries()) {
      text(link.label, file, `${id}.links[${i}].label`);
      if (!LINK_TYPES.has(link.type)) fail(file, `${id}.links[${i}].type`, `must be one of: ${[...LINK_TYPES].join(', ')}`);
      httpsUrl(link.url, file, `${id}.links[${i}].url`);
    }
    if (project.testList) project.testList.forEach((item, i) => text(item, file, `${id}.testList[${i}]`));
    if (project.images) {
      if (!Array.isArray(project.images)) fail(file, `${id}.images`, 'must be a list');
      for (const [i, image] of project.images.entries()) await validateImage(image, file, `${id}.images[${i}]`);
    }
    if (project.evidenceTable) {
      const table = project.evidenceTable;
      text(table.caption, file, `${id}.evidenceTable.caption`);
      if (!Array.isArray(table.columns) || !table.columns.length) fail(file, `${id}.evidenceTable.columns`, 'must list column names');
      for (const [i, row] of (table.rows || []).entries()) {
        if (!Array.isArray(row.cells) || row.cells.length !== table.columns.length) fail(file, `${id}.evidenceTable.rows[${i}]`, `needs ${table.columns.length} cells`);
      }
    }
    if (project.signal) {
      text(project.signal.value, file, `${id}.signal.value`);
      text(project.signal.label, file, `${id}.signal.label`);
    }
  }
  if (!projects.some(project => project.featured)) fail(file, 'root', 'mark at least one project as "featured": true');
}

const DATE = /^\d{4}(?:-(?:0[1-9]|1[0-2]))?$/;

export function validateJourney(journey, projectSlugs, file = 'src/journey.json') {
  if (!Array.isArray(journey.entries) || !journey.entries.length) fail(file, 'entries', 'must be a non-empty list');
  if (!Array.isArray(journey.years) || !journey.years.every(Number.isInteger)) fail(file, 'years', 'must be a list of years');
  if (!Number.isInteger(journey.earlierBefore)) fail(file, 'earlierBefore', 'must be a year');
  const ids = new Set();
  for (const [index, entry] of journey.entries.entries()) {
    const id = `entry ${index + 1} (${entry?.id || 'no id'})`;
    for (const key of ['id', 'organization', 'role', 'summary']) text(entry[key], file, `${id}.${key}`);
    if (!/^[a-z0-9-]+$/.test(entry.id) || ids.has(entry.id)) fail(file, `${id}.id`, 'must be unique lowercase-with-hyphens');
    ids.add(entry.id);
    if (!ENTRY_KINDS.has(entry.kind)) fail(file, `${id}.kind`, `must be one of: ${[...ENTRY_KINDS].join(', ')}`);
    if (!DATE.test(entry.start)) fail(file, `${id}.start`, 'use YYYY or YYYY-MM');
    if (entry.end !== 'present' && !DATE.test(entry.end)) fail(file, `${id}.end`, 'use YYYY, YYYY-MM, or "present"');
    if (entry.end !== 'present' && entry.end.slice(0, 7) < entry.start.slice(0, 7)) fail(file, `${id}.end`, 'ends before it starts');
    const startYear = Number(entry.start.slice(0, 4));
    if (startYear >= journey.earlierBefore && !journey.years.includes(startYear)) fail(file, `${id}.start`, `year ${startYear} is not listed in "years"`);
    if (entry.link) {
      text(entry.link.label, file, `${id}.link.label`);
      const match = /^\/work\/([a-z0-9-]+)\/$/.exec(entry.link.href || '');
      if (match) {
        if (!projectSlugs.has(match[1])) fail(file, `${id}.link.href`, `no project with slug "${match[1]}"`);
      } else {
        httpsUrl(entry.link.href, file, `${id}.link.href`);
      }
    }
  }
}

export function validateProfile(profile, file = 'src/profile.json') {
  for (const key of ['name', 'headline', 'heroHeadline', 'supporting', 'location', 'email', 'description']) text(profile[key], file, key);
  for (const key of ['siteUrl', 'linkedin', 'github']) httpsUrl(profile[key], file, key);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(profile.email)) fail(file, 'email', 'is not a valid address');
  for (const key of ['about', 'domains', 'skills', 'education', 'certifications']) {
    if (!Array.isArray(profile[key]) || !profile[key].length) fail(file, key, 'must be a non-empty list');
  }
  profile.domains.forEach((d, i) => { text(d.title, file, `domains[${i}].title`); text(d.text, file, `domains[${i}].text`); });
  profile.skills.forEach((s, i) => { text(s.title, file, `skills[${i}].title`); s.items.forEach((item, j) => text(item, file, `skills[${i}].items[${j}]`)); });
  profile.education.forEach((e, i) => ['degree', 'dates', 'institution'].forEach(k => text(e[k], file, `education[${i}].${k}`)));
}

async function readJson(name) {
  const path = join(root, 'src', name);
  try {
    return JSON.parse(await readFile(path, 'utf8'));
  } catch (error) {
    throw new ContentError(`src/${name}: could not be read as JSON (${error.message})`);
  }
}

export async function loadSite() {
  const [profile, journey, projects] = await Promise.all([
    readJson('profile.json'), readJson('journey.json'), readJson('projects.json'),
  ]);
  validateProfile(profile);
  await validateProjects(projects);
  validateJourney(journey, new Set(projects.map(project => project.slug)));
  await assetExists('/assets/og.png', 'public', 'social preview');
  return { profile, journey, projects };
}

export async function build(outDir = join(root, 'dist')) {
  const site = await loadSite();
  const pages = renderSite(site);
  await rm(outDir, { recursive: true, force: true });
  await cp(publicDir, outDir, { recursive: true });
  await writeFile(join(outDir, 'assets', 'stars.css'), starCss());
  for (const [path, html] of pages) {
    const directory = join(outDir, path);
    await mkdir(directory, { recursive: true });
    await writeFile(join(directory, 'index.html'), html + '\n');
  }
  await writeFile(join(outDir, '404.html'), renderNotFound(site) + '\n');
  await writeFile(join(outDir, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${site.profile.siteUrl}/sitemap.xml\n`);
  const urls = [...pages.keys()].map(path => `  <url><loc>${site.profile.siteUrl}/${path ? path + '/' : ''}</loc></url>`).join('\n');
  await writeFile(join(outDir, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
  return { site, pages };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const devIndex = process.argv.indexOf('--print-dev-page');
    if (devIndex > 0) {
      // Used by src/serve.mjs: prints a local-only page to stdout, writes nothing.
      const { renderDevPages } = await import('./site.mjs');
      process.stdout.write(renderDevPages(await loadSite()).get(process.argv[devIndex + 1]) ?? '');
      process.exit(0);
    }
    const outIndex = process.argv.indexOf('--out');
    const { site, pages } = await build(outIndex > 0 ? process.argv[outIndex + 1] : undefined);
    console.log(`Generated ${pages.size} pages from ${site.projects.length} projects and ${site.journey.entries.length} journey entries.`);
  } catch (error) {
    if (error instanceof ContentError) {
      console.error('Build failed: ' + error.message);
      process.exit(1);
    }
    throw error;
  }
}
