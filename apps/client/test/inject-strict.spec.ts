import { createApp } from 'vue';
import { describe, expect, it } from 'vitest';

import { injectStrict } from '../src/shared/utils/inject-strict';

describe('injectStrict', () => {
  it('answers what the app provides', () => {
    const app = createApp({});
    app.provide('answer', 42);

    expect(app.runWithContext(() => injectStrict<number>('answer'))).toBe(42);
  });

  it('keeps a provided falsy value', () => {
    const app = createApp({});
    app.provide('zero', 0);

    expect(app.runWithContext(() => injectStrict<number>('zero'))).toBe(0);
  });

  it('fails, naming the key, when nothing provides it', () => {
    const app = createApp({});

    expect(() =>
      app.runWithContext(() => injectStrict<number>('missing')),
    ).toThrow(/"missing"/);
  });
});
