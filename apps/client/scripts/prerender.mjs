// Turns the server-rendered build (dist/ssr) into static files for Cloudflare
// Workers assets (dist/static), so crawlers get real HTML without JavaScript.
//
//   pnpm run build:static     (= build:ssr, then this script)
//
// - Public pages are rendered once, logged out, and saved as <path>.html.
//   The same client bundle then hydrates them, as the server-rendered site did.
// - shell.html is an empty page of the same bundle. src-worker serves it for
//   the routes that cannot be prerendered (accounts, pages, groups, login...).
// - 404.html is the "not found" route, which Workers serves with status 404.
// - sitemap.xml lists the public pages.
//
// Nothing user-specific may end up in these files: they are rendered without
// cookies, and the script refuses to write a page that looks logged in.
import { spawn } from 'node:child_process';
import {
  appendFile,
  cp,
  mkdir,
  readdir,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildHeaderRules } from './csp.mjs';
import { checkSeo } from './seo-checks.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ssrDir = join(root, 'dist/ssr');
const outDir = join(root, 'dist/static');

const SITE = 'https://deepnotes.app';

// Routes (by name, see src/router/routes.ts) that are NOT prerendered: they need
// a session, a code in the URL, or redirect depending on who is logged in.
// Keep in step with `run_worker_first` in wrangler.jsonc (checked below).
const SHELL_ROUTES = new Set([
  'login',
  'register',
  'finish-registration',
  'verify-email',
  'delete-account',
  'delete-account/confirm',
  'delete-account/keep',
  'subscribed',
  'account/general',
  'account/billing',
  'account/security',
  'group',
  'pages',
  'page',
]);

// Public routes that stay out of the sitemap
const NOT_IN_SITEMAP = new Set([]);

// ---------------------------------------------------------------------------

let server;

function fail(message) {
  console.error(`prerender: ${message}`);
  server?.kill();
  process.exit(1);
}

// Route names that the router declares
const routesSource = await readFile(join(root, 'src/router/routes.ts'), 'utf8');
const routeNames = [...routesSource.matchAll(/^\s*name: '([^']+)'/gm)].map(
  (match) => match[1],
);

for (const name of SHELL_ROUTES) {
  if (!routeNames.includes(name)) fail(`unknown shell route "${name}"`);
}

// Every other route is public; by convention its path is "/" + name
const publicPaths = routeNames
  .filter((name) => !SHELL_ROUTES.has(name))
  .map((name) => (name === 'home' ? '/' : `/${name}`));

// What wrangler.jsonc sends to the worker (the shell) instead of the assets
const wranglerSource = await readFile(join(root, 'wrangler.jsonc'), 'utf8');
const workerFirst = JSON.parse(wranglerSource.replace(/^\s*\/\/.*$/gm, ''))
  .assets.run_worker_first;

function matchesPattern(pattern, path) {
  return pattern.endsWith('/*')
    ? path === pattern.slice(0, -2) || path.startsWith(pattern.slice(0, -1))
    : path === pattern;
}

// Paths the worker must answer: every shell route (with an example parameter)
const shellExamples = {
  login: '/login',
  register: '/register',
  'finish-registration': '/finish-registration',
  'verify-email': '/verify-email/abc',
  'delete-account': '/delete-account',
  'delete-account/confirm': '/delete-account/confirm',
  'delete-account/keep': '/delete-account/keep',
  subscribed: '/subscribed',
  'account/general': '/account/general',
  'account/billing': '/account/billing',
  'account/security': '/account/security',
  group: '/groups/abc',
  pages: '/pages',
  page: '/pages/abc',
};

for (const name of SHELL_ROUTES) {
  const path = shellExamples[name];
  if (path == null) fail(`add an example path for shell route "${name}"`);
  if (!workerFirst.some((pattern) => matchesPattern(pattern, path))) {
    fail(
      `${path} is a shell route but run_worker_first in wrangler.jsonc does not cover it`,
    );
  }
}
for (const path of publicPaths) {
  if (workerFirst.some((pattern) => matchesPattern(pattern, path))) {
    fail(
      `${path} is prerendered but run_worker_first in wrangler.jsonc covers it`,
    );
  }
}

// ---------------------------------------------------------------------------
// Render with the built server (no backend is needed: logged-out public pages
// never call it, and a failing call would make the page fail to render)

const port = 20000 + Math.floor(Math.random() * 20000);

server = spawn('node', ['index.js'], {
  cwd: ssrDir,
  env: { ...process.env, PORT: String(port), PROD: '1' },
  stdio: ['ignore', 'pipe', 'pipe'],
});

let serverLog = '';
let serverExit;
server.stdout.on('data', (data) => (serverLog += data));
server.stderr.on('data', (data) => (serverLog += data));
server.on('exit', (code, signal) => (serverExit = { code, signal }));

// The end of the server's output, with long lines cut: a crash prints the
// minified source line it happened in, which would bury the error itself
function serverLogTail() {
  const lines = serverLog
    .split('\n')
    .map((line) =>
      line.length > 400
        ? `${line.slice(0, 200)} ... ${line.slice(-150)}`
        : line,
    );

  return lines.slice(-60).join('\n');
}

async function waitForServer() {
  // A busy machine (the Docker build runs several steps at once) can take a
  // while to start it
  for (let i = 0; i < 300; i++) {
    if (serverExit != null) {
      fail(
        `the server stopped (${
          serverExit.signal ?? `exit code ${serverExit.code}`
        }) before it answered:\n${serverLogTail()}`,
      );
    }

    try {
      await fetch(`http://localhost:${port}/robots.txt`);
      return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }
  fail(`the server did not start in 60 s:\n${serverLogTail()}`);
}

async function render(path) {
  const response = await fetch(`http://localhost:${port}${path}`);

  if (response.status !== 200) {
    fail(
      `${path} answered ${response.status}, expected 200\n${serverLogTail()}`,
    );
  }

  return await response.text();
}

// The page without its content: same head and scripts, empty #q-app
const APP_OPEN = /<div id="?q-app"?[^>]*>/;
const APP_CLOSE = '</div></body></html>';

function toShell(html) {
  const open = html.match(APP_OPEN);
  if (open == null || !html.endsWith(APP_CLOSE)) {
    fail('unexpected server-rendered markup: cannot build shell.html');
  }

  return (
    html
      .slice(0, open.index + open[0].length)
      // Whatever the rendered route put in the head does not apply to other routes
      .replace(/<title>[^<]*<\/title>/, '<title>DeepNotes</title>')
      .replace(/<meta [^>]*data-qmeta[^>]*>/g, '')
      .replace(/<link [^>]*data-qmeta[^>]*>/g, '')
      // Quasar's client reads this to learn which tags the server put in the head
      // (and removes it), so it must stay, describing the empty head above
      .replace(
        /<script id="?qmeta-init"?>.*?<\/script>/s,
        '<script id="qmeta-init">window.__Q_META__={"title":"DeepNotes"}</script>',
      )
      .replace(/ data-server-rendered(="[^"]*")?/, '') + APP_CLOSE
  );
}

const pagesWithoutH1 = [];

function checkPage(path, html, notFoundHtml) {
  const problems = [];

  const seo = checkSeo(path, html, SITE);
  problems.push(...seo.problems);
  if (seo.warnings.includes('no <h1>')) pagesWithoutH1.push(path);

  const text = html
    .replace(/<(script|style)[\s\S]*?<\/\1>/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ');
  if (text.length < 300) problems.push('almost no text');
  // Rendered logged out, with nothing of a session
  if (!html.includes('"auth":{"loggedIn":false,"userId":"","sessionId":""')) {
    problems.push('initial state is not a logged-out one');
  }
  if (/<body[^>]*data-server-rendered/.test(html) === false) {
    problems.push('not server-rendered');
  }
  if (html.includes('data-page="not-found"') || html === notFoundHtml) {
    problems.push('rendered the "not found" page');
  }

  if (problems.length > 0) fail(`${path}: ${problems.join(', ')}`);
}

try {
  await waitForServer();

  await rm(outDir, { recursive: true, force: true });
  await mkdir(outDir, { recursive: true });
  await cp(join(ssrDir, 'client'), outDir, { recursive: true });

  const notFoundHtml = await render('/this-page-does-not-exist');
  if (!notFoundHtml.includes('data-page="not-found"')) {
    fail('the catch-all route no longer renders the "not found" page');
  }

  // URL path -> HTML, for the Content-Security-Policy of each page
  const pagesForCsp = new Map();

  const shellHtml = toShell(notFoundHtml);

  await writeFile(join(outDir, '404.html'), notFoundHtml);
  await writeFile(join(outDir, 'shell.html'), shellHtml);

  // The Worker answers the session-only routes with this file, asked for as /shell
  pagesForCsp.set('/shell', shellHtml);

  for (const path of publicPaths) {
    const html = await render(path);

    checkPage(path, html, notFoundHtml);

    // Workers serves /pricing from pricing.html, and / from index.html
    const file = path === '/' ? 'index.html' : `${path.slice(1)}.html`;

    await mkdir(dirname(join(outDir, file)), { recursive: true });
    await writeFile(join(outDir, file), html);

    pagesForCsp.set(path, html);

    console.log(`prerender: ${path} -> ${file}`);
  }

  await appendFile(
    join(outDir, '_headers'),
    buildHeaderRules(pagesForCsp, {
      appServerUrl: process.env.APP_SERVER_URL,
      realtimeServerUrl: process.env.REALTIME_SERVER_URL,
      collabServerUrl: process.env.COLLAB_SERVER_URL,
    }),
  );
} finally {
  server.kill();
}

// ---------------------------------------------------------------------------
// Sitemap

const sitemapPaths = publicPaths.filter((path) => !NOT_IN_SITEMAP.has(path));

await writeFile(
  join(outDir, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    sitemapPaths
      .map(
        (path) =>
          `  <url><loc>${SITE}${path === '/' ? '/' : path}</loc></url>\n`,
      )
      .join('') +
    `</urlset>\n`,
);

// ---------------------------------------------------------------------------
// The stylesheets must have gone through Tailwind: when its Vite plugin does
// not run, the build still succeeds but ships the raw directives.

for (const file of await readdir(join(outDir, 'assets'))) {
  if (!file.endsWith('.css')) continue;

  const css = await readFile(join(outDir, 'assets', file), 'utf8');

  if (/@tailwind\b|@theme\b/.test(css)) {
    fail(`${file} still contains Tailwind directives: its plugin did not run`);
  }

  // A scoped `:global(.dark) .x` once compiled to a bare `.dark{display:none}`,
  // which hid the whole page in the dark theme
  if (/(^|[}\s,])\.(dark|light)\{display:/.test(css)) {
    fail(`${file} has a bare .dark/.light rule that sets display`);
  }
}

console.log(`prerender: ${publicPaths.length} pages, sitemap, shell, 404`);
if (pagesWithoutH1.length > 0) {
  console.warn(`prerender: no <h1> on ${pagesWithoutH1.join(' ')}`);
}
