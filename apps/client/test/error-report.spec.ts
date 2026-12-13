import { describe, expect, it, vi } from 'vitest';

import {
  clientErrorUrl,
  createErrorReporter,
  errorReport,
  MAX_REPORTS,
} from '../src/shared/utils/error-report';

const error = (stack: string, name = 'TypeError') => ({
  name,
  message: 'secret note text',
  stack,
});

describe('errorReport', () => {
  it('keeps the positions in our code, and nothing that was said', () => {
    const report = errorReport(
      'window',
      error(`TypeError: secret note text
    at open (https://deepnotes.app/assets/page-Ab1.js:2:345)
    at https://deepnotes.app/pages/abc123:10:5
    at chrome-extension://xyz/inject.js:1:1
save@https://deepnotes.app/assets/index-9f.js:7:8`),
    );

    expect(report).toEqual({
      source: 'window',
      name: 'TypeError',
      frames: ['/assets/page-Ab1.js:2:345', '/assets/index-9f.js:7:8'],
    });
    expect(JSON.stringify(report)).not.toMatch(/secret|abc123|extension/);
  });

  it.each([
    ['no stack', { name: 'Error' }],
    ['only other people’s code', error('at x (moz-extension://a/b.js:1:1)')],
    ['not an error', 'a string'],
    ['nothing', undefined],
  ])('says nothing for %s', (_name, value) => {
    expect(errorReport('promise', value)).toBeUndefined();
  });

  it('does not pass on a name that could carry text', () => {
    expect(
      errorReport('vue', error('/assets/a.js:1:1', 'My note: hello'))?.name,
    ).toBe('Error');
  });
});

it('reports each fault once, and not without end', () => {
  const send = vi.fn();
  const report = createErrorReporter(send);

  report('window', error('/assets/a.js:1:1'));
  report('window', error('/assets/a.js:1:1'));
  expect(send).toHaveBeenCalledOnce();

  for (let line = 2; line < 20; line++) {
    report('window', error(`/assets/a.js:${line}:1`));
  }

  expect(send).toHaveBeenCalledTimes(MAX_REPORTS);
});

describe('clientErrorUrl', () => {
  it.each(['https://api.example/trpc', 'https://api.example/trpc/'])(
    'is at the root of the server, not under %s',
    (appServerUrl) => {
      expect(clientErrorUrl(appServerUrl)).toBe(
        'https://api.example/client-error',
      );
    },
  );
});

describe('a request that got no answer', () => {
  const stack = `TRPCClientError: Failed to fetch
    at from (https://deepnotes.app/assets/index-9f.js:7:8)`;
  const failed = (cause: unknown) =>
    errorReport('vue', { name: 'TRPCClientError', stack, cause });

  it('is not reported: offline, or the page was left', () => {
    expect(failed(new TypeError('Failed to fetch'))).toBeUndefined();
    expect(failed({ name: 'AbortError' })).toBeUndefined();
  });

  it('is told apart from an answer that could not be read, or refused', () => {
    expect(failed(new SyntaxError('Unexpected token <'))).toBeDefined();
    expect(failed(undefined)).toBeDefined();
  });
});
