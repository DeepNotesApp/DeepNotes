import { afterEach, describe, expect, it, vi } from 'vitest';

import { withHeartbeat } from '../src/heartbeat';

const URL_ = 'https://ping.example/abc';

function stubFetch(result: () => Promise<Response>) {
  const fetch = vi.fn((_url: string, _init?: RequestInit) => result());
  vi.stubGlobal('fetch', fetch);

  return fetch;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('withHeartbeat', () => {
  it('pings success only after the job finished', async () => {
    const fetch = stubFetch(async () => new Response());

    await withHeartbeat(URL_, async () => {
      expect(fetch).not.toHaveBeenCalled();
    });

    expect(fetch.mock.calls.map(([url]) => url)).toEqual([URL_]);
  });

  it('reports a failed job and still throws its error', async () => {
    const fetch = stubFetch(async () => new Response());

    await expect(
      withHeartbeat(URL_, async () => {
        throw new Error('job');
      }),
    ).rejects.toThrow('job');

    expect(fetch.mock.calls.map(([url]) => url)).toEqual([`${URL_}/fail`]);
  });

  it('does not fail the job when the monitor is down', async () => {
    stubFetch(async () => {
      throw new Error('offline');
    });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    await withHeartbeat(URL_, async () => {});

    expect(warn).toHaveBeenCalledOnce();
  });
});
