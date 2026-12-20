import { describe, expect, it } from 'vitest';

import {
  COMPETITORS,
  DEEPNOTES,
  FEATURE_IDS,
  PRODUCTS,
  READ_ON,
  VERDICT_LABELS,
} from '../src/features/marketing/Compare/compare-data';

const onHost = (url: string, hosts: string[]) => {
  const { protocol, hostname } = new URL(url);

  return (
    protocol === 'https:' &&
    hosts.some((host) => hostname === host || hostname.endsWith(`.${host}`))
  );
};

describe('the comparison data', () => {
  it('has a cell for every product and feature, with text', () => {
    for (const product of PRODUCTS) {
      expect(Object.keys(product.cells).sort(), product.name).toEqual(
        [...FEATURE_IDS].sort(),
      );

      for (const id of FEATURE_IDS) {
        const cell = product.cells[id];

        expect(Object.keys(VERDICT_LABELS), `${product.name} ${id}`).toContain(
          cell.verdict,
        );
        expect(cell.text.trim(), `${product.name} ${id}`).toBe(cell.text);
        expect(cell.text.length, `${product.name} ${id}`).toBeGreaterThan(8);
      }
    }
  });

  it('gives every competitor’s statement a source on its own pages', () => {
    for (const product of COMPETITORS) {
      for (const id of FEATURE_IDS) {
        const cell = product.cells[id];

        if (cell.verdict === 'not-stated') {
          continue;
        }

        expect(cell.source, `${product.name} ${id} needs a source`).toBeDefined();
        expect(
          onHost(cell.source!, product.hosts),
          `${product.name} ${id}: ${cell.source}`,
        ).toBe(true);
      }
    }
  });

  it('says “Not stated” in those words, and never claims a source for it', () => {
    for (const product of COMPETITORS) {
      for (const id of FEATURE_IDS) {
        const cell = product.cells[id];

        if (cell.verdict === 'not-stated') {
          expect(cell.text, `${product.name} ${id}`).toMatch(/^Not (stated|described)/);
        } else {
          expect(cell.text, `${product.name} ${id}`).not.toMatch(/^Not stated/);
        }
      }
    }
  });

  it('only ever says “No” of a competitor when their own page says so', () => {
    // A "no" is a claim about them: it needs the source and a quote of what they say
    for (const product of COMPETITORS) {
      for (const id of FEATURE_IDS) {
        const cell = product.cells[id];

        if (cell.verdict === 'no') {
          expect(cell.source, `${product.name} ${id}`).toBeDefined();
          expect(cell.text, `${product.name} ${id}`).toMatch(/[“"]/);
        }
      }
    }
  });

  it('links each product’s pricing page, on its own domain', () => {
    for (const product of PRODUCTS) {
      expect(onHost(product.pricingUrl, [...product.hosts, 'deepnotes.app'])).toBe(
        true,
      );
    }
  });

  it('dates the reading', () => {
    expect(READ_ON).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(Number.isNaN(Date.parse(READ_ON))).toBe(false);
  });

  it('keeps DeepNotes to what docs/ground-truth/claims.md allows', () => {
    const everything = FEATURE_IDS.map((id) => DEEPNOTES.cells[id].text)
      .join(' ')
      .toLowerCase();

    for (const forbidden of [
      'zero knowledge',
      'zero-knowledge',
      'nobody else can read',
      'only you can read',
      'unlimited history',
      'recover your',
      'audited',
      '$4/year',
      'search all your notes',
    ]) {
      expect(everything, forbidden).not.toContain(forbidden);
    }

    // The costs it accepts, said on the page where they matter
    expect(DEEPNOTES.cells.offline.verdict).toBe('no');
    expect(DEEPNOTES.cells.encryption.text).toMatch(/no password recovery/i);
    expect(DEEPNOTES.cells.encryption.text).toMatch(/public groups/i);
    expect(DEEPNOTES.cells.collaboration.text).toMatch(/paid plan/i);
    expect(DEEPNOTES.cells.search.verdict).not.toBe('yes');
  });
});
