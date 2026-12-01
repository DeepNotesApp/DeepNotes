import { describe, expect, it } from 'vitest';

import { getClientIp } from '../src/utils/client-ip';

const request = (
  remoteAddress: string,
  headers: Record<string, string> = {},
) => ({ socket: { remoteAddress }, headers });

const VISITOR = '203.0.113.7';
const CLOUDFLARE = '172.68.1.20';
const PROXY = '10.0.1.5';

describe('client IP address', () => {
  it('is the visitor behind Cloudflare and the local proxy', () => {
    expect(
      getClientIp(
        request(PROXY, {
          'x-forwarded-for': CLOUDFLARE,
          'cf-connecting-ip': VISITOR,
        }),
      ),
    ).toBe(VISITOR);
  });

  it('is the same when the proxy keeps the earlier addresses', () => {
    expect(
      getClientIp(
        request(PROXY, {
          'x-forwarded-for': `${VISITOR}, ${CLOUDFLARE}`,
          'cf-connecting-ip': VISITOR,
        }),
      ),
    ).toBe(VISITOR);
  });

  it('handles IPv6 and IPv4-mapped addresses', () => {
    expect(
      getClientIp(
        request(`::ffff:${PROXY}`, {
          'x-forwarded-for': '2606:4700::1',
          'cf-connecting-ip': '2001:db8::7',
        }),
      ),
    ).toBe('2001:db8::7');
  });

  it('ignores addresses claimed by a visitor who skips Cloudflare', () => {
    // Through the local proxy
    expect(
      getClientIp(
        request(PROXY, {
          'x-forwarded-for': `198.51.100.1, ${VISITOR}`,
          'cf-connecting-ip': '198.51.100.2',
        }),
      ),
    ).toBe(VISITOR);

    // Directly to a published port
    expect(
      getClientIp(
        request(VISITOR, {
          'x-forwarded-for': CLOUDFLARE,
          'cf-connecting-ip': '198.51.100.2',
        }),
      ),
    ).toBe(VISITOR);
  });

  it('is the connecting address without any proxy', () => {
    expect(getClientIp(request(VISITOR))).toBe(VISITOR);
    expect(getClientIp(request('::1'))).toBe('::1');
  });

  it('ignores malformed headers', () => {
    expect(
      getClientIp(
        request(PROXY, {
          'x-forwarded-for': 'unknown',
          'cf-connecting-ip': VISITOR,
        }),
      ),
    ).toBe(PROXY);
    expect(
      getClientIp(
        request(PROXY, {
          'x-forwarded-for': CLOUDFLARE,
          'cf-connecting-ip': 'x',
        }),
      ),
    ).toBe(CLOUDFLARE);
  });
});
