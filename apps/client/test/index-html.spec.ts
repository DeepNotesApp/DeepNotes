import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

const html = readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');

describe('index.html', () => {
  it('has no script file that blocks the first paint', () => {
    const blocking = [...html.matchAll(/<script\b[^>]*\bsrc=[^>]*>/gs)]
      .map((match) => match[0])
      .filter((tag) => !/\b(defer|async)\b|type="module"/.test(tag));

    expect(blocking).toEqual([]);
  });

  it('still loads the password hashing script, which the app needs at login', () => {
    expect(html).toMatch(/src="\/argon2-bundled\.min\.js"/);
  });
});
