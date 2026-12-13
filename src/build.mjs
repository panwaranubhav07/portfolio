import { cp, mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderSite } from './site.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = join(root, 'public');
const output = join(root, 'dist');
const projects = JSON.parse(await readFile(join(root, 'src/projects.json'), 'utf8'));
const projectSlugs = new Set();
const allowedStatuses = new Set([
  'Live demo', 'Project demo', 'Read-only demo', 'Public source',
  'Research outline', 'Earlier case study', 'Earlier project', 'Prototype',
]);

function requireText(value, field) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(field + ' must be nonempty text');
  }
}

if (!Array.isArray(projects) || !projects.length) {
  throw new Error('The project catalog must contain at least one project.');
}

for (const project of projects) {
  for (const field of ['slug', 'title', 'category', 'status', 'summary', 'problem', 'approach', 'outcome', 'scope']) {
    requireText(project[field], 'Project ' + (project.slug || '(missing slug)') + ': ' + field);
  }
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(project.slug) || projectSlugs.has(project.slug)) {
    throw new Error('Invalid or duplicate project slug: ' + project.slug);
  }
  projectSlugs.add(project.slug);
  if (!allowedStatuses.has(project.status)) throw new Error('Unknown project status: ' + project.status);
  if (!Array.isArray(project.stack) || !Array.isArray(project.links)) {
    throw new Error(project.slug + ': stack and links must be arrays');
  }
  for (const tag of project.stack) requireText(tag, project.slug + ': stack tag');
  if (project.signal && (!Array.isArray(project.signal) || project.signal.length !== 2)) {
    throw new Error(project.slug + ': signal must contain a value and explanation');
  }
  for (const text of project.signal || []) requireText(text, project.slug + ': signal');
  for (const link of project.links) {
    requireText(link.label, project.slug + ': link label');
    requireText(link.url, project.slug + ': link URL');
    if (new URL(link.url).protocol !== 'https:') throw new Error(project.slug + ': expected an HTTPS link');
  }
  if (project.image) {
    const { src, alt, caption, width, height } = project.image;
    if (!/^\/assets\/[\w.-]+\.(?:webp|png|jpg)$/.test(src) || ![width, height].every(x => Number.isInteger(x) && x > 0)) {
      throw new Error(project.slug + ': invalid image path or dimensions');
    }
    requireText(alt, project.slug + ': image alt');
    requireText(caption, project.slug + ': image caption');
    if (!(await stat(join(source, src))).isFile()) throw new Error(project.slug + ': invalid image asset');
  }
}

const pages = renderSite(projects);
await rm(output, { recursive: true, force: true });
await cp(source, output, { recursive: true });

for (const [path, html] of pages) {
  const directory = join(output, path);
  await mkdir(directory, { recursive: true });
  await writeFile(join(directory, 'index.html'), html + '\n');
}
console.log('Generated ' + pages.size + ' pages from ' + projects.length + ' project records.');
