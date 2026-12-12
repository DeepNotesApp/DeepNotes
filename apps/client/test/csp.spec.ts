import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';

import {
  buildHeaderRules,
  buildPolicy,
  inlineScriptHashes,
  REPORT_ONLY,
  // @ts-expect-error a build script, written in plain JavaScript
} from '../scripts/csp.mjs';

const hash = (code: string) =>
  `'sha256-${createHash('sha256').update(code).digest('base64')}'`;

const servers = {
  appServerUrl: 'https://app-server.deepnotes.app/trpc',
  realtimeServerUrl: 'wss://realtime-server.deepnotes.app',
  collabServerUrl: 'wss://collab-server.deepnotes.app',
};

describe('inline script hashes', () => {
  it('hashes each inline script exactly as the browser reads it', () => {
    const code = 'window.__Q_META__={"title":"DeepNotes"}';

    expect(
      inlineScriptHashes(
        `<head><script id="qmeta-init">${code}</script></head>`,
      ),
    ).toEqual([hash(code)]);
  });

  it('keeps whitespace in the hash, because the browser does too', () => {
    expect(inlineScriptHashes('<script>\n x \n</script>')).toEqual([
      hash('\n x \n'),
    ]);
    expect(hash('\n x \n')).not.toBe(hash('x'));
  });

  it('skips files and data blocks, and lists a repeated script once', () => {
    const html = [
      '<script src="/assets/index.js" type="module" crossorigin></script>',
      '<script type="application/ld+json">{"a":1}</script>',
      '<script>a()</script>',
      '<script>a()</script>',
      '<script type="module">b()</script>',
    ].join('');

    expect(inlineScriptHashes(html)).toEqual([hash('a()'), hash('b()')].sort());
  });

  it('is empty for a page without inline scripts', () => {
    expect(inlineScriptHashes('<p>hello</p>')).toEqual([]);
  });
});

describe('policy', () => {
  const policy = buildPolicy([hash('a()')], servers) as string;
  const directive = (name: string) =>
    policy.split('; ').find((part) => part.startsWith(`${name} `)) ?? '';

  it('allows only the page, its hashed scripts and the known third parties to run code', () => {
    const scripts = directive('script-src');

    expect(scripts).toContain("'self'");
    expect(scripts).toContain(hash('a()'));
    expect(scripts).not.toContain("'unsafe-inline'");
    expect(scripts).not.toContain("'unsafe-eval'");
    expect(scripts).not.toContain('*');
  });

  it('closes what nothing needs', () => {
    expect(directive('object-src')).toBe("object-src 'none'");
    expect(directive('frame-ancestors')).toBe("frame-ancestors 'none'");
    expect(directive('base-uri')).toBe("base-uri 'self'");
    expect(directive('default-src')).toBe("default-src 'self'");
  });

  it('lets the page reach its own servers, over the scheme each one uses', () => {
    const connect = directive('connect-src');

    expect(connect).toContain('https://app-server.deepnotes.app');
    // What takes several steps (changing the password...) is a WebSocket
    expect(connect).toContain('wss://app-server.deepnotes.app');
    expect(connect).toContain('wss://realtime-server.deepnotes.app');
    expect(connect).toContain('wss://collab-server.deepnotes.app');
    // An origin has no path
    expect(connect).not.toContain('/trpc');
  });

  it('reports to the API server', () => {
    expect(directive('report-uri')).toBe(
      'report-uri https://app-server.deepnotes.app/csp-report',
    );
  });

  it('still builds without server addresses (a local build)', () => {
    const local = buildPolicy([], {}) as string;

    expect(local).toContain("connect-src 'self' data: blob: https:");
    expect(local).not.toContain('report-uri');
    expect(local).not.toContain('undefined');
  });
});

describe('header rules', () => {
  it("writes one rule per page, each with that page's own scripts", () => {
    const rules = buildHeaderRules(
      new Map([
        ['/pricing', '<script>one()</script>'],
        ['/', '<script>two()</script>'],
      ]),
      servers,
    ) as string;

    const header = REPORT_ONLY
      ? 'Content-Security-Policy-Report-Only'
      : 'Content-Security-Policy';

    expect(rules).toContain(`\n/pricing\n  ${header}: `);
    expect(rules).toContain(`\n/\n  ${header}: `);

    const [root, pricing] = rules
      .split('\n/')
      .filter(Boolean)
      .map((rule) => rule);

    // Sorted by path, and a page's rule holds its hash but not another page's
    expect(rules.indexOf('\n/\n')).toBeLessThan(rules.indexOf('\n/pricing\n'));
    expect(root).toBeDefined();
    expect(pricing).toBeDefined();
    expect(
      rules.slice(rules.indexOf('\n/pricing\n')).includes(hash('one()')),
    ).toBe(true);
    expect(
      rules.slice(rules.indexOf('\n/\n'), rules.indexOf('\n/pricing\n')),
    ).not.toContain(hash('one()'));
  });

  it('refuses a rule Cloudflare would silently drop (a header line over 2000 characters)', () => {
    const many = Array.from(
      { length: 40 },
      (_, i) => `<script>script${i}()</script>`,
    ).join('');

    expect(() => buildHeaderRules(new Map([['/big', many]]), servers)).toThrow(
      /characters long/,
    );
  });
});
