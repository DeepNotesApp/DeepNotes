import { PLANS } from 'src/features/marketing/Pricing/plans';
import {
  article,
  softwareApplication,
} from 'src/features/marketing/structured-data';
import {
  canonicalUrl,
  jsonLdScript,
  SHARE_IMAGE,
  withSocialMeta,
} from 'src/shared/utils/social-meta';
import { describe, expect, it } from 'vitest';

const page = {
  title: 'Pricing - DeepNotes',
  meta: { description: { name: 'description', content: 'Plans and prices.' } },
};

describe('canonicalUrl', () => {
  it('is the page address without a trailing slash', () => {
    expect(canonicalUrl('/')).toBe('https://deepnotes.app/');
    expect(canonicalUrl('/pricing/')).toBe('https://deepnotes.app/pricing');
    expect(canonicalUrl('/whitepaper//')).toBe(
      'https://deepnotes.app/whitepaper',
    );
  });
});

describe('withSocialMeta', () => {
  const result = withSocialMeta(page, { path: '/pricing' });
  const meta = result.meta ?? {};

  it('names Open Graph tags by property and Twitter tags by name', () => {
    for (const [key, tag] of Object.entries(meta)) {
      if (key.startsWith('og:')) {
        expect(tag).toMatchObject({ property: key });
        expect(tag).not.toHaveProperty('name');
      }
      if (key.startsWith('twitter:')) {
        expect(tag).toMatchObject({ name: key });
        expect(tag).not.toHaveProperty('property');
      }
    }
  });

  it('copies the page title and description into both families', () => {
    expect(meta['og:title']?.content).toBe(page.title);
    expect(meta['twitter:title']?.content).toBe(page.title);
    expect(meta['og:description']?.content).toBe('Plans and prices.');
    expect(meta['twitter:description']?.content).toBe('Plans and prices.');
  });

  it('points og:url and the canonical link at the same clean address', () => {
    expect(meta['og:url']?.content).toBe('https://deepnotes.app/pricing');
    expect(result.link?.canonical).toEqual({
      rel: 'canonical',
      href: 'https://deepnotes.app/pricing',
    });
  });

  it('describes the share image completely', () => {
    expect(meta['og:image']?.content).toBe(SHARE_IMAGE.url);
    expect(meta['og:image:width']?.content).toBe('1200');
    expect(meta['og:image:height']?.content).toBe('628');
    expect(meta['og:image:alt']?.content).toBeTruthy();
    expect(meta['twitter:card']?.content).toBe('summary_large_image');
  });

  it('is a website unless the page says it is an article', () => {
    expect(meta['og:type']?.content).toBe('website');
    expect(
      withSocialMeta(page, { path: '/a', type: 'article' }).meta?.['og:type']
        ?.content,
    ).toBe('article');
  });

  it('keeps what the page set itself, and adds no title it was not given', () => {
    const withoutTitle = withSocialMeta({}, { path: '/' });

    expect(meta.description).toEqual(page.meta.description);
    expect(withoutTitle.meta?.['og:title']).toBeUndefined();
    expect(withoutTitle.meta?.['og:description']).toBeUndefined();
  });
});

describe('structured data', () => {
  it('is escaped so that no text can end its script', () => {
    const script = jsonLdScript('x', { a: '</script><b>' });

    expect(script.x.type).toBe('application/ld+json');
    expect(script.x.innerHTML).not.toContain('<');
    expect(JSON.parse(script.x.innerHTML as string)).toEqual({
      a: '</script><b>',
    });
  });

  it('prices the software from the plans, in what is actually charged', () => {
    const data = softwareApplication({ description: 'd', plans: PLANS });
    const prices = data.offers.map((offer) => [offer.name, offer.price]);

    // "$4 per month billed yearly" is $48 a year, never "$4"
    expect(prices).toContainEqual(['Pro, billed yearly', '48.00']);
    expect(prices).toContainEqual(['Pro, billed monthly', '5.00']);
    expect(prices).toContainEqual(['Basic (free)', '0']);
  });

  it('claims no rating, award or company', () => {
    const text = JSON.stringify([
      softwareApplication({ description: 'd', plans: PLANS }),
      article({
        path: '/a',
        headline: 'h',
        description: 'd',
        datePublished: '2023-12-17',
      }),
    ]);

    expect(text).not.toMatch(/aggregateRating|review|award|Organization/i);
  });
});
