import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

import shell from '../src-worker/index.js';

const root = path.resolve(__dirname, '..');

/** The rules of public/_headers: path pattern -> header name -> value */
function parseHeaders(text: string) {
  const rules: Record<string, Record<string, string>> = {};
  let current: Record<string, string> | undefined;

  for (const line of text.split('\n')) {
    if (line.trim() === '' || line.trim().startsWith('#')) continue;

    if (!line.startsWith(' ')) {
      current = rules[line.trim()] = {};
    } else {
      const [name, ...value] = line.trim().split(':');

      current![name.trim()] = value.join(':').trim();
    }
  }

  return rules;
}

const rules = parseHeaders(
  readFileSync(path.join(root, 'public/_headers'), 'utf8'),
);

describe('public/_headers', () => {
  it('protects every page and file', () => {
    expect(rules['/*']).toMatchObject({
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
    });
    expect(rules['/*']['Permissions-Policy']).toContain('camera=()');
    expect(rules['/*']['Permissions-Policy']).toContain('microphone=()');
  });

  it('caches only what is named by its content, and revalidates the rest', () => {
    expect(rules['/assets/*']['Cache-Control']).toContain('immutable');
    expect(rules['/sw.js']['Cache-Control']).toBe('no-cache');
    expect(rules['/manifest.webmanifest']['Cache-Control']).toBe('no-cache');
    expect(rules['/*']['Cache-Control']).toBeUndefined();
  });
});

describe('the shell worker', () => {
  const env = {
    ASSETS: {
      fetch: async (request: Request) =>
        new Response(`shell for ${new URL(request.url).pathname}`, {
          headers: { 'Content-Type': 'text/html' },
        }),
    },
  };

  const get = (url: string, method = 'GET') =>
    shell.fetch(new Request(`https://deepnotes.app${url}`, { method }), env);

  it('serves the shell for every route, whatever the address', async () => {
    const response = await get('/pages/abc?x=1');

    expect(await response.text()).toBe('shell for /shell');
    expect(response.headers.get('Content-Type')).toBe('text/html');
  });

  it('keeps private and one-time routes out of search results', async () => {
    for (const url of [
      '/pages',
      '/pages/abc',
      '/groups/abc',
      '/account/billing',
      '/verify-email/abc',
      '/delete-account',
      '/delete-account/confirm',
      '/subscribed',
      '/finish-registration',
    ]) {
      expect((await get(url)).headers.get('X-Robots-Tag'), url).toBe('noindex');
    }
  });

  it('lets login and register be found, with or without a trailing slash', async () => {
    for (const url of ['/login', '/register', '/login/', '/register?x=1']) {
      expect((await get(url)).headers.get('X-Robots-Tag'), url).toBeNull();
    }
  });

  it('answers only GET and HEAD', async () => {
    const response = await get('/pages', 'POST');

    expect(response.status).toBe(405);
    expect(response.headers.get('Allow')).toBe('GET, HEAD');
  });
});
