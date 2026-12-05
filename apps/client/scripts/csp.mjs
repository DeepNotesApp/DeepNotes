// The Content-Security-Policy of the static site, written into `_headers` by
// scripts/prerender.mjs.
//
// Static files cannot carry a nonce, so each page names the exact inline
// scripts it contains by their hash: an injected script has no hash and does
// not run. It is sent as Report-Only first: the browser reports what it would
// block (to `report-uri`, logged by the API Worker) and blocks nothing. Switch
// REPORT_ONLY off once the reports are quiet.
import { createHash } from 'node:crypto';

export const REPORT_ONLY = true;

// The values of `type` that make a script run
const RUNS = new Set([
  '',
  'module',
  'text/javascript',
  'application/javascript',
]);

/** The hashes of the page's inline scripts, as CSP source expressions */
export function inlineScriptHashes(html) {
  const hashes = new Set();

  for (const match of html.matchAll(
    /<script(\s[^>]*)?>([\s\S]*?)<\/script>/g,
  )) {
    const attributes = match[1] ?? '';

    // Files are covered by 'self'
    if (/\ssrc\s*=/.test(attributes)) {
      continue;
    }

    // A block of data (JSON-LD...) never runs, so it needs no hash
    const type = /\stype\s*=\s*"?([^"\s>]*)/
      .exec(attributes)?.[1]
      ?.toLowerCase();

    if (type != null && !RUNS.has(type)) {
      continue;
    }

    hashes.add(
      `'sha256-${createHash('sha256').update(match[2]).digest('base64')}'`,
    );
  }

  return [...hashes].sort();
}

function origin(url) {
  try {
    return url ? new URL(url).origin : undefined;
  } catch {
    return undefined;
  }
}

// `new URL('wss://x').origin` is "null" for non-web schemes in some engines
function wsOrigin(url) {
  const httpOrigin = origin(url?.replace(/^ws/, 'http'));

  return httpOrigin?.replace(/^http/, 'ws');
}

/**
 * @param {string[]} scriptHashes
 * @param {{ appServerUrl?: string; realtimeServerUrl?: string; collabServerUrl?: string }} servers
 */
export function buildPolicy(scriptHashes, servers = {}) {
  // The API over HTTPS, the realtime and collab servers over WebSockets
  const apiOrigins = [
    origin(servers.appServerUrl),
    wsOrigin(servers.realtimeServerUrl),
    wsOrigin(servers.collabServerUrl),
  ].filter(Boolean);

  const reportTo = origin(servers.appServerUrl);

  const directives = [
    ['default-src', "'self'"],
    [
      'script-src',
      "'self'",
      "'wasm-unsafe-eval'",
      ...scriptHashes,
      'https://js.stripe.com',
      'https://challenges.cloudflare.com',
    ],
    // Vue writes style attributes
    ['style-src', "'self'", "'unsafe-inline'"],
    ['img-src', "'self'", 'data:', 'blob:', 'https:'],
    ['font-src', "'self'", 'data:'],
    ['media-src', "'self'", 'data:', 'blob:', 'https:'],
    [
      'connect-src',
      "'self'",
      ...apiOrigins,
      'https://api.stripe.com',
      'https://r.stripe.com',
    ],
    [
      'frame-src',
      'https://js.stripe.com',
      'https://hooks.stripe.com',
      'https://challenges.cloudflare.com',
      'https://www.youtube-nocookie.com',
      'https://www.youtube.com',
    ],
    ['worker-src', "'self'", 'blob:'],
    ['manifest-src', "'self'"],
    ['object-src', "'none'"],
    ['base-uri', "'self'"],
    ['form-action', "'self'"],
    ['frame-ancestors', "'none'"],
    ...(reportTo ? [['report-uri', `${reportTo}/csp-report`]] : []),
  ];

  return directives.map((parts) => parts.join(' ')).join('; ');
}

/**
 * The `_headers` rules to append: one per page, because the inline scripts
 * differ between pages.
 * @param {Map<string, string>} pages URL path -> HTML
 */
export function buildHeaderRules(pages, servers) {
  const header = REPORT_ONLY
    ? 'Content-Security-Policy-Report-Only'
    : 'Content-Security-Policy';

  let rules = '';

  for (const [path, html] of [...pages].sort(([a], [b]) =>
    a.localeCompare(b),
  )) {
    const line = `  ${header}: ${buildPolicy(
      inlineScriptHashes(html),
      servers,
    )}`;

    // Cloudflare ignores header lines longer than 2000 characters
    if (line.length > 2000) {
      throw new Error(
        `The policy of ${path} is ${line.length} characters long`,
      );
    }

    rules += `\n${path}\n${line}\n`;
  }

  return rules;
}
