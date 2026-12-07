// Serves ./static the way Cloudflare Workers assets does for apps/client/wrangler.jsonc:
// - paths in assets.run_worker_first get shell.html (src-worker/index.js)
// - a file, else <path>.html (index.html for /), else 404.html with status 404
// Only for the browser test; the real thing is checked with `wrangler dev`.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

// Run from apps/client, where the build writes dist/static
const root = join(process.cwd(), 'dist/static');

const workerFirst = JSON.parse(
  (await readFile(join(process.cwd(), 'wrangler.jsonc'), 'utf8')).replace(/^\s*\/\/.*$/gm, ''),
).assets.run_worker_first;

const matches = (pattern, path) =>
  pattern.endsWith('/*')
    ? path === pattern.slice(0, -2) || path.startsWith(pattern.slice(0, -1))
    : path === pattern;

const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.webp': 'image/webp', '.ico': 'image/x-icon', '.txt': 'text/plain', '.xml': 'application/xml',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.wasm': 'application/wasm',
};

async function tryRead(file) {
  if (!file.startsWith(root)) return null;
  try {
    return { file, body: await readFile(file) };
  } catch {
    return null;
  }
}

createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
  const clean = path.length > 1 ? path.replace(/\/+$/, '') : path;

  let status = 200;
  let found;

  if (workerFirst.some((pattern) => matches(pattern, clean))) {
    found = await tryRead(join(root, 'shell.html'));
  } else {
    found =
      (clean !== '/' && (await tryRead(join(root, clean)))) ||
      (await tryRead(join(root, clean === '/' ? 'index.html' : `${clean}.html`)));
  }

  if (!found) {
    status = 404;
    found = await tryRead(join(root, '404.html'));
  }

  res.writeHead(status, {
    'Content-Type': types[extname(found.file)] ?? 'application/octet-stream',
    'Cache-Control': 'no-store',
  });
  res.end(found.body);
}).listen(3003);
