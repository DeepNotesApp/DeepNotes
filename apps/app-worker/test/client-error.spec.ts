import { afterEach, describe, expect, it, vi } from 'vitest';

import { handleClientError } from '../src/client-error';

const post = (body: string, length = body.length) =>
  new Request('https://api.example/client-error', {
    method: 'POST',
    body,
    headers: { 'content-length': String(length) },
  });

const report = {
  source: 'window',
  name: 'TypeError',
  frames: ['/assets/page-Ab1.js:2:345'],
};

describe('client error endpoint', () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);

  afterEach(() => log.mockClear());

  it('logs a report on one line', async () => {
    const response = await handleClientError(post(JSON.stringify(report)));

    expect(response.status).toBe(204);
    expect(log).toHaveBeenCalledWith(
      'Client error (window): TypeError /assets/page-Ab1.js:2:345',
    );
  });

  it.each([
    ['not JSON', 'hello'],
    ['another field', JSON.stringify({ ...report, message: 'text' })],
    ['text for a name', JSON.stringify({ ...report, name: 'a b\nc' })],
    ['another address', JSON.stringify({ ...report, frames: ['/pages/abc'] })],
    ['an unknown source', JSON.stringify({ ...report, source: 'x' })],
  ])('logs nothing for %s', async (_name, body) => {
    expect((await handleClientError(post(body))).status).toBe(400);
    expect(log).not.toHaveBeenCalled();
  });

  it('does not read a large body', async () => {
    expect((await handleClientError(post('{}', 100_000))).status).toBe(413);
  });
});
