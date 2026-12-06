import { describe, expect, it } from 'vitest';

import { resolveNoteLinkUrl } from '../src/shared/utils/link-url';

describe('resolveNoteLinkUrl', () => {
  it('keeps the existing behavior for empty values, paths and web addresses', () => {
    expect(resolveNoteLinkUrl('')).toBe('');
    expect(resolveNoteLinkUrl(undefined)).toBe('');
    expect(resolveNoteLinkUrl('/pages/abc')).toBe(
      'https://deepnotes.app/pages/abc',
    );
    expect(resolveNoteLinkUrl('pages/abc')).toBe(
      'https://deepnotes.app/pages/abc',
    );
    expect(resolveNoteLinkUrl('https://example.com/a?b=1#c')).toBe(
      'https://example.com/a?b=1#c',
    );
    expect(resolveNoteLinkUrl('http://example.com')).toBe('http://example.com');
    expect(resolveNoteLinkUrl('  https://example.com ')).toBe(
      'https://example.com',
    );
  });

  it('stays on the site for scheme-less text, whatever it looks like', () => {
    expect(resolveNoteLinkUrl('javascript:alert(1)')).toBe(
      'https://deepnotes.app/javascript:alert(1)',
    );
    expect(resolveNoteLinkUrl('//evil.example/x')).toBe(
      'https://deepnotes.app//evil.example/x',
    );
  });

  it.each([
    'javascript://%0Aalert(document.domain)',
    'JaVaScRiPt://%0aalert(1)',
    ' \tjavascript://%0Aalert(1)',
    'java\tscript://%0Aalert(1)',
    'java\nscript://%0Aalert(1)',
    'data://text/html,<script>alert(1)</script>',
    'vbscript://x',
    'blob://x',
    'file:///etc/passwd',
    'ftp://example.com/file',
    'https://',
    '://',
  ])('drops %j', (link) => {
    expect(resolveNoteLinkUrl(link)).toBe('');
  });

  it('never returns an address that is not http(s) on the site or the web', () => {
    for (const link of [
      'x://y',
      'javascript:alert(1)//://',
      '\u0000javascript://%0Aalert(1)',
    ]) {
      const result = resolveNoteLinkUrl(link);

      expect(result === '' || /^https?:\/\//i.test(result)).toBe(true);
    }
  });
});
