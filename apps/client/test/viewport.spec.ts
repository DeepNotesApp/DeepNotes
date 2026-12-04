// Zoom is allowed by default (accessibility); only the canvas routes lock it,
// because the canvas handles pinching itself. Runs the real script from index.html.
import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

const html = readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');
const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
  .map((match) => match[1])
  .find((code) => code.includes('viewport'))!;

function contentFor(pathname: string) {
  const meta = {
    content: html.match(/id="viewport"[\s\S]*?content="([^"]*)"/)![1],
    setAttribute(name: string, value: string) {
      if (name === 'content') meta.content = value;
    },
  };

  new Function('document', 'location', script)(
    { getElementById: () => meta },
    { pathname },
  );

  return meta.content;
}

describe('viewport', () => {
  it('can be zoomed on the public pages', () => {
    for (const p of ['/', '/pricing', '/help/x', '/account/general', '/pagesx']) {
      expect(contentFor(p)).not.toContain('user-scalable=no');
    }
  });

  it('is locked on the canvas routes', () => {
    for (const p of ['/pages/abc', '/pages', '/groups/g1']) {
      expect(contentFor(p)).toContain('user-scalable=no');
    }
  });
});

describe('home page picture preload', () => {
  const heroScript = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
    .map((match) => match[1])
    .find((code) => code.includes('canvas-'))!;

  function preloaded(pathname: string, dark: boolean) {
    const links: { href?: string }[] = [];

    new Function('document', 'location', heroScript)(
      {
        createElement: () => ({}),
        head: { appendChild: (link: { href?: string }) => links.push(link) },
        documentElement: { classList: { contains: () => dark } },
      },
      { pathname },
    );

    return links.map((link) => link.href);
  }

  it('preloads the picture of the active theme on the home page only', () => {
    expect(preloaded('/', true)).toEqual(['/screenshots/canvas-dark.webp']);
    expect(preloaded('/', false)).toEqual(['/screenshots/canvas-light.webp']);
    expect(preloaded('/pricing', false)).toEqual([]);
  });
});
