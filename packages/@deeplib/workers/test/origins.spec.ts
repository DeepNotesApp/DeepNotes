import { describe, expect, it } from 'vitest';

import { isOriginAllowed } from '../src/auth';

const request = (origin?: string) =>
  new Request('https://realtime.example/', {
    headers: origin == null ? {} : { origin },
  });

describe('WebSocket origins', () => {
  const allowed = 'https://deepnotes.app, https://staging.deepnotes.app';

  it('accepts the listed origins, with or without spaces around the commas', () => {
    expect(isOriginAllowed(request('https://deepnotes.app'), allowed)).toBe(
      true,
    );
    expect(
      isOriginAllowed(request('https://staging.deepnotes.app'), allowed),
    ).toBe(true);
  });

  it('refuses the others (a browser always sends its Origin)', () => {
    expect(isOriginAllowed(request('https://evil.example'), allowed)).toBe(
      false,
    );
    expect(
      isOriginAllowed(request('https://deepnotes.app.evil.example'), allowed),
    ).toBe(false);
  });

  it('lets clients that are not browsers through: they have no cookies of the visitor to abuse', () => {
    expect(isOriginAllowed(request(), allowed)).toBe(true);
  });

  // The deploy script refuses to deploy without CLIENT_URL (scripts/workers-prepare.mjs)
  it('accepts anything when no origins are configured', () => {
    expect(isOriginAllowed(request('https://evil.example'), undefined)).toBe(
      true,
    );
    expect(isOriginAllowed(request('https://evil.example'), '  ')).toBe(true);
  });
});
