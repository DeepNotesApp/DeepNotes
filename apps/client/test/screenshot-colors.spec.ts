import { describe, expect, it } from 'vitest';

import { replaceModernColors } from '../src/features/toolbar/screenshot-colors';

const replace = (value: string) => {
  const seen: string[] = [];
  const result = replaceModernColors(value, (color) => {
    seen.push(color);
    return `rgba(${seen.length})`;
  });

  return { result, seen };
};

describe('replaceModernColors', () => {
  it('leaves what html2canvas reads', () => {
    for (const value of ['rgb(1, 2, 3)', 'rgba(1, 2, 3, 0.5)', 'none', '']) {
      expect(replace(value)).toEqual({ result: value, seen: [] });
    }
  });

  it('replaces what color-mix() computes to', () => {
    expect(replace('color(srgb 0.2 0.1 0.1 / 0.3)')).toEqual({
      result: 'rgba(1)',
      seen: ['color(srgb 0.2 0.1 0.1 / 0.3)'],
    });
  });

  it('replaces the other color spaces', () => {
    for (const value of [
      'oklab(0.5 0 0)',
      'oklch(0.5 0.1 20 / 50%)',
      'lab(50% 0 0)',
      'lch(50% 0 0)',
      'color-mix(in srgb, red 30%, transparent)',
    ]) {
      expect(replace(value).seen).toEqual([value]);
    }
  });

  it('replaces each color of a longer value, whole', () => {
    const { result, seen } = replace(
      'linear-gradient(color(srgb 1 0 0), rgb(0, 0, 0), color-mix(in srgb, color(srgb 0 0 1) 50%, red))',
    );

    expect(result).toBe('linear-gradient(rgba(1), rgb(0, 0, 0), rgba(2))');
    expect(seen).toHaveLength(2);
  });

  it('is not fooled by names that only end like one', () => {
    expect(replace('url(my-color(1).png)').seen).toEqual([]);
  });
});
