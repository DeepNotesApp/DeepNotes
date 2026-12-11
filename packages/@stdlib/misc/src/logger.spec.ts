import { afterEach, describe, expect, it, vi } from 'vitest';

import { mainLogger } from './logger';

describe('the server log', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  /** What reaches the console from one `info` and one `error` */
  function written() {
    const lines: unknown[] = [];

    for (const method of ['log', 'info', 'debug', 'warn', 'error'] as const) {
      vi.spyOn(console, method).mockImplementation((...args) => {
        lines.push(args.join(' '));
      });
    }

    mainLogger.info('only-in-development');
    mainLogger.error('always');

    return lines.join('\n');
  }

  it('drops info once deployed', () => {
    vi.stubEnv('NODE_ENV', '');
    vi.stubEnv('DEV', false);
    vi.stubEnv('CLIENT', '');

    const output = written();

    expect(output).toContain('always');
    expect(output).not.toContain('only-in-development');
  });

  it('keeps it in development', () => {
    vi.stubEnv('DEV', true);

    expect(written()).toContain('only-in-development');
  });
});
