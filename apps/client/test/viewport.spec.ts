// The browser must never zoom the page, on any route: only a canvas zooms, and
// it handles pinching itself. A script that locked it per route once missed
// client-side navigation, so the lock is static.
import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

const html = readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');

describe('viewport', () => {
  it('is locked from the first load, with no route-dependent script', () => {
    const content = html.match(/id="viewport"[\s\S]*?content="([^"]*)"/)![1];

    expect(content).toContain('user-scalable=no');
    expect(content).toContain('maximum-scale=1');
    expect(content).toContain('minimum-scale=1');
    expect(html).not.toMatch(/getElementById\('viewport'\)/);
  });
});
