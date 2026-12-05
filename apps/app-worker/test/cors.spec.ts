import { describe, expect, it } from 'vitest';

import { isCorsOriginAllowed } from '../src/cors';

const production = { CLIENT_URL: 'https://deepnotes.app' };

describe('API origins', () => {
  it('accepts the web client and requests without an Origin', () => {
    expect(isCorsOriginAllowed('https://deepnotes.app', production)).toBe(true);
    expect(isCorsOriginAllowed(null, production)).toBe(true);
  });

  it.each([
    'https://evil.example',
    'https://deepnotes.app.evil.example',
    'http://deepnotes.app',
    'https://deepnotes.app:8443',
    'http://localhost',
    'capacitor://deepnotes.app',
    'null',
  ])('refuses %s', (origin) => {
    expect(isCorsOriginAllowed(origin, production)).toBe(false);
  });

  it('refuses every page when CLIENT_URL is not set, instead of matching "undefined"', () => {
    expect(isCorsOriginAllowed('https://deepnotes.app', {})).toBe(false);
    expect(isCorsOriginAllowed('', { CLIENT_URL: '' })).toBe(false);
  });

  it('opens up only in development mode', () => {
    expect(isCorsOriginAllowed('http://localhost:9000', { DEV: 'true' })).toBe(
      true,
    );
    expect(isCorsOriginAllowed('http://localhost:9000', { DEV: '' })).toBe(
      false,
    );
  });
});
