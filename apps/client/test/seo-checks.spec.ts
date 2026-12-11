import { describe, expect, it } from 'vitest';

import {
  checkSeo,
  headTags,
  // @ts-expect-error a build script, written in plain JavaScript
} from '../scripts/seo-checks.mjs';

const SITE = 'https://deepnotes.app';

function page(overrides: { drop?: string[]; extra?: string } = {}) {
  const tags: Record<string, string> = {
    title: '<title>Pricing - DeepNotes</title>',
    description:
      '<meta name="description" content="Plans and prices of DeepNotes, from the free plan to Pro.">',
    canonical: `<link rel="canonical" href="${SITE}/pricing">`,
    'og:type': '<meta property="og:type" content="website">',
    'og:site_name': '<meta property="og:site_name" content="DeepNotes">',
    'og:url': `<meta property="og:url" content="${SITE}/pricing">`,
    'og:title': '<meta property="og:title" content="Pricing - DeepNotes">',
    'og:description':
      '<meta property="og:description" content="Plans and prices of DeepNotes, from the free plan to Pro.">',
    'og:image': `<meta property="og:image" content="${SITE}/meta-image.png">`,
    'og:image:width': '<meta property="og:image:width" content="1200">',
    'og:image:height': '<meta property="og:image:height" content="628">',
    'og:image:alt': '<meta property="og:image:alt" content="A picture">',
    'twitter:card': '<meta name="twitter:card" content="summary_large_image">',
    'twitter:title':
      '<meta name="twitter:title" content="Pricing - DeepNotes">',
    'twitter:description':
      '<meta name="twitter:description" content="Plans and prices.">',
    'twitter:image': `<meta name="twitter:image" content="${SITE}/meta-image.png">`,
  };

  for (const key of overrides.drop ?? []) delete tags[key];

  return `<!doctype html><html><head>${Object.values(tags).join('')}${
    overrides.extra ?? ''
  }</head><body><h1>Pricing</h1></body></html>`;
}

const problemsOf = (html: string, path = '/pricing') =>
  checkSeo(path, html, SITE).problems as string[];

describe('checkSeo', () => {
  it('accepts a complete page', () => {
    expect(problemsOf(page())).toEqual([]);
  });

  it('wants a title and a description of a useful length', () => {
    expect(problemsOf(page({ drop: ['title'] }))).toContain('no <title>');
    expect(problemsOf(page({ drop: ['description'] }))).toContain(
      'no meta description',
    );
    expect(
      problemsOf(
        page({ drop: ['title'], extra: `<title>${'x'.repeat(71)}</title>` }),
      ).join(),
    ).toContain('71 characters');
  });

  it('wants the canonical link to be the page address', () => {
    expect(problemsOf(page({ drop: ['canonical'] }))).toContain(
      'no canonical link',
    );
    expect(problemsOf(page(), '/whitepaper').join()).toContain('canonical is');
    expect(
      problemsOf(page({ extra: `<link rel="canonical" href="${SITE}/x">` })),
    ).toContain('more than one canonical link');
  });

  it('refuses Open Graph tags named by "name"', () => {
    const wrong = page({
      drop: ['og:title'],
      extra: '<meta name="og:title" content="Pricing - DeepNotes">',
    });

    expect(problemsOf(wrong).join()).toContain('Open Graph uses "property"');
    expect(problemsOf(wrong)).toContain('no og:title');
  });

  it('wants every preview tag, the title and description agreeing', () => {
    expect(problemsOf(page({ drop: ['og:image:alt'] }))).toContain(
      'no og:image:alt',
    );
    expect(problemsOf(page({ drop: ['twitter:card'] }))).toContain(
      'no twitter:card',
    );
    expect(
      problemsOf(
        page({
          drop: ['og:title'],
          extra: '<meta property="og:title" content="Other">',
        }),
      ),
    ).toContain('og:title differs from <title>');
  });

  it('refuses a relative or foreign image', () => {
    expect(
      problemsOf(
        page({
          drop: ['og:image'],
          extra: '<meta property="og:image" content="/meta-image.png">',
        }),
      ).join(),
    ).toContain('og:image is not an absolute URL');
  });

  it('refuses structured data that is not valid', () => {
    const ld = (body: string) =>
      page({ extra: `<script type="application/ld+json">${body}</script>` });

    expect(
      problemsOf(ld('{"@context":"https://schema.org","@type":"Article"}')),
    ).toEqual([]);
    expect(problemsOf(ld('{nope'))).toContain(
      'a JSON-LD block is not valid JSON',
    );
    expect(problemsOf(ld('{"a":1}'))).toContain(
      'a JSON-LD block has no @context/@type',
    );
  });

  it('refuses a picture without alt text, and allows a decorative alt=""', () => {
    const withImg = (img: string) => page().replace('</body>', `${img}</body>`);

    expect(problemsOf(withImg('<img src="/a.webp">'))).toContain(
      '1 <img> without an alt attribute',
    );
    expect(problemsOf(withImg('<img src="/a.webp" alt="A thing">'))).toEqual(
      [],
    );
    expect(problemsOf(withImg('<img src="/a.webp" alt="">'))).toEqual([]);
  });

  it('only warns about a missing h1', () => {
    const result = checkSeo(
      '/pricing',
      page().replace('<h1>Pricing</h1>', ''),
      SITE,
    );

    expect(result.problems).toEqual([]);
    expect(result.warnings).toContain('no <h1>');
  });
});

describe('headTags', () => {
  it('reads attributes in any order, quoted or not, and decodes entities', () => {
    const tags = headTags(
      '<head><meta content="a &amp; b" property=og:title><title>T &amp; U</title></head>',
    );

    expect(tags.meta[0]).toMatchObject({
      property: 'og:title',
      content: 'a & b',
    });
    expect(tags.title).toBe('T & U');
  });
});
