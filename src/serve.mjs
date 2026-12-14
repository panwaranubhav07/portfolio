// Local preview server for Windows, macOS, or Linux.
//   node src/serve.mjs            → http://localhost:8641/
// Rebuilds dist/ in a fresh Node process on start and whenever src/ or
// public/ changes, so code edits are always picked up, then serves dist/.
// Local-only comparison pages (such as /hero-options/) are rendered on
// request and are never written to dist/.

import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { watch } from 'node:fs';
import { execFile } from 'node:child_process';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const buildScript = join(root, 'src', 'build.mjs');
const dist = join(root, 'dist');
const port = Number(process.env.PORT) || 8641;
const devPages = new Set(['hero-options']);
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8', '.json': 'application/json',
};

const runNode = args => new Promise(resolve => {
  execFile(process.execPath, [buildScript, ...args], { cwd: root, maxBuffer: 20 * 1024 * 1024 }, (error, stdout, stderr) =>
    resolve({ ok: !error, stdout, stderr: (stderr || error?.message || '').trim() }));
});

let lastError = '';
let building = Promise.resolve();
function rebuild(reason) {
  building = building.then(async () => {
    const result = await runNode([]);
    const time = new Date().toLocaleTimeString();
    lastError = result.ok ? '' : result.stderr;
    console.log(result.ok ? `[${time}] ${result.stdout.trim()} (${reason})` : `[${time}] ${result.stderr}`);
  });
  return building;
}

await rebuild('start');
let timer;
for (const folder of ['src', 'public']) {
  watch(join(root, folder), { recursive: true }, () => {
    clearTimeout(timer);
    timer = setTimeout(() => rebuild('file change'), 150);
  });
}

createServer(async (request, response) => {
  await building;
  const url = new URL(request.url, 'http://localhost');
  const path = decodeURIComponent(url.pathname);
  if (lastError) {
    response.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
    return response.end(lastError);
  }
  const key = path.replace(/^\/|\/$/g, '');
  if (devPages.has(key)) {
    if (!path.endsWith('/')) { response.writeHead(301, { location: path + '/' }); return response.end(); }
    const result = await runNode(['--print-dev-page', key]);
    response.writeHead(result.ok ? 200 : 500, { 'content-type': result.ok ? types['.html'] : 'text/plain; charset=utf-8', 'cache-control': 'no-store' });
    return response.end(result.ok ? result.stdout : result.stderr);
  }
  let file = normalize(join(dist, path));
  if (file !== dist && !file.startsWith(dist + sep)) { response.writeHead(403); return response.end(); }
  try {
    let info = await stat(file);
    if (info.isDirectory()) {
      if (!path.endsWith('/')) { response.writeHead(301, { location: path + '/' + url.search }); return response.end(); }
      file = join(file, 'index.html');
      info = await stat(file);
    }
    response.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    response.end(await readFile(file));
  } catch {
    response.writeHead(404, { 'content-type': types['.html'] });
    response.end(await readFile(join(dist, '404.html')).catch(() => 'Not found'));
  }
}).listen(port, () => console.log(`Preview: http://localhost:${port}/  ·  Editorial option: http://localhost:${port}/hero-options/`));
