// Writes the public pages as static files for Cloudflare Workers assets
// (dist/static), so crawlers get real HTML without JavaScript.
//
//   pnpm run build:static     (both builds of the app, then this script)
//
// - Public pages are rendered once, logged out, and saved as <path>.html.
//   The client bundle then hydrates them.
// - shell.html is an empty page of the same bundle. src-worker serves it for
//   the routes that cannot be prerendered (accounts, pages, groups, login...).
// - 404.html is the "not found" route, which Workers serves with status 404.
// - sitemap.xml lists the public pages.
//
// Nothing user-specific may end up in these files: they are rendered without
// a session, and the script refuses to write a page that looks logged in.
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
import { fileURLToPath, pathToFileURL } from 'node:url';

import { buildHeaderRules } from './csp.mjs';
import { loadEnv } from './env.mjs';
import { checkSeo } from './seo-checks.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const clientDir = join(root, 'dist/client');
const serverDir = join(root, 'dist/server');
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

function fail(message) {
  console.error(`prerender: ${message}`);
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
// Render (no backend is needed: logged-out public pages never call it, and a
// failing call would make the page fail to render)

const env = loadEnv();

const { render } = await import(
  pathToFileURL(join(serverDir, 'entry-server.js')).href
);

/** For each component, the files the browser needs to show it */
const manifest = JSON.parse(
  await readFile(join(clientDir, '.vite/ssr-manifest.json'), 'utf8'),
);

// The page every other is made from. Its comments are for whoever edits it
const template = (
  await readFile(join(clientDir, 'index.html'), 'utf8')
).replace(/<!--[\s\S]*?-->\s*/g, '');

/** Fills in the template; each part must be there, once */
function fill(parts) {
  return parts.reduce((html, [placeholder, text]) => {
    if (html.split(placeholder).length !== 2) {
      fail(`index.html must have "${placeholder}" exactly once`);
    }

    // A function, because `$&` and the like mean something in a string
    return html.replace(placeholder, () => text);
  }, template);
}

/** Tags that fetch the route's own files along with the page, not after it */
function preloadTags(modules) {
  const files = new Set([...modules].flatMap((id) => manifest[id] ?? []));

  return [...files]
    .filter((file) => !template.includes(`"${file}"`))
    .map((file) => {
      if (file.endsWith('.js')) {
        return `<link rel="modulepreload" crossorigin href="${file}">`;
      }

      if (file.endsWith('.css')) {
        return `<link rel="stylesheet" crossorigin href="${file}">`;
      }

      // Pictures and fonts are fetched when something shows them: a preload is
      // downloaded whether the page does or not
      return '';
    })
    .join('');
}

// The text font, which every page shows
const textFont = (await readdir(join(clientDir, 'assets'))).find((file) =>
  /^geist-latin-wght.*\.woff2$/.test(file),
);

if (textFont == null) fail('the text font is not among the built files');

const fontTag = `<link rel="preload" href="/assets/${textFont}" as="font" type="font/woff2" crossorigin>`;

async function renderPage(path) {
  const page = await render(path);

  return fill([
    ['<title>DeepNotes</title>', page.head],
    ['</head>', `${fontTag}${preloadTags(page.modules)}</head>`],
    [
      '<body spellcheck="false">',
      `<body spellcheck="false" class="${page.bodyClass}" data-server-rendered>`,
    ],
    ['<div id="app"></div>', `<div id="app">${page.html}</div>${page.state}`],
  ]);
}

/** A page without content: what the browser starts from for the other routes */
const shellHtml = fill([['</head>', `${fontTag}</head>`]]);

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

await rm(outDir, { recursive: true, force: true });
await mkdir(outDir, { recursive: true });
await cp(clientDir, outDir, { recursive: true });
// Only this script reads the manifest: it is not for browsers
await rm(join(outDir, '.vite'), { recursive: true });

const notFoundHtml = await renderPage('/this-page-does-not-exist');
if (!notFoundHtml.includes('data-page="not-found"')) {
  fail('the catch-all route no longer renders the "not found" page');
}

// URL path -> HTML, for the Content-Security-Policy of each page
const pagesForCsp = new Map();

await writeFile(join(outDir, '404.html'), notFoundHtml);
await writeFile(join(outDir, 'shell.html'), shellHtml);

// The Worker answers the session-only routes with this file, asked for as /shell
pagesForCsp.set('/shell', shellHtml);

for (const path of publicPaths) {
  const html = await renderPage(path);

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
    appServerUrl: env.APP_SERVER_URL,
    realtimeServerUrl: env.REALTIME_SERVER_URL,
    collabServerUrl: env.COLLAB_SERVER_URL,
  }),
);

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

// Rendering leaves timers behind (the realtime client's, for one)
process.exit(0);
