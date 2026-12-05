import { afterEach, describe, expect, it, vi } from 'vitest';

import { handleCspReport } from '../src/csp-report';

const post = (body: string, headers: Record<string, string> = {}) =>
  new Request('https://api.example/csp-report', {
    method: 'POST',
    body,
    headers: {
      'content-type': 'application/csp-report',
      'content-length': String(body.length),
      ...headers,
    },
  });

describe('CSP report endpoint', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

  afterEach(() => {
    warn.mockClear();
  });

  it('answers 204 and logs the report on one line', async () => {
    const response = await handleCspReport(post('{\n "a": 1\n}'), () => 0);

    expect(response.status).toBe(204);
    expect(warn).toHaveBeenCalledWith('CSP report:', '{ "a": 1 }');
  });

  it('logs only a sample of the reports, but still answers all of them', async () => {
    const response = await handleCspReport(post('{}'), () => 0.9);

    expect(response.status).toBe(204);
    expect(warn).not.toHaveBeenCalled();
  });

  it('cuts a long report short', async () => {
    await handleCspReport(
      post('x'.repeat(5000), { 'content-length': '5000' }),
      () => 0,
    );

    expect((warn.mock.calls[0][1] as string).length).toBe(2000);
  });

  it('refuses a body whose size is not declared', async () => {
    const request = post('{}');

    request.headers.delete('content-length');

    expect((await handleCspReport(request, () => 0)).status).toBe(413);
  });

  it('refuses a body that is too big without reading it', async () => {
    const request = post('x', { 'content-length': String(1024 * 1024) });
    const read = vi.spyOn(request, 'text');

    expect((await handleCspReport(request, () => 0)).status).toBe(413);
    expect(read).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
  });
});
