import {
  arrowShade,
  arrowShades,
  colorNames,
  colorNameToColorHex,
  toColorName,
} from 'src/features/canvas/colors';
import { describe, expect, it } from 'vitest';

describe('colors', () => {
  it('keeps the names it knows', () => {
    for (const name of colorNames()) {
      expect(toColorName(name)).toBe(name);
    }
  });

  it('falls back to grey for names from old or foreign data', () => {
    expect(toColorName('')).toBe('grey');
    expect(toColorName('#ff0000')).toBe('grey');
    expect(toColorName('constructor')).toBe('grey');
  });

  it('maps names to hex (arrows) and theme variables (notes)', () => {
    expect(colorNameToColorHex('arrows', 'red')).toMatch(/^#[0-9A-F]{6}$/i);
    expect(colorNameToColorHex('notes', 'red')).toBe('var(--note-red)');
    expect(colorNameToColorHex('notes', 'nope')).toBe('var(--note-grey)');
    expect(colorNameToColorHex('arrows', 'nope')).toBe(
      colorNameToColorHex('arrows', 'grey'),
    );
  });
});

describe('arrow shades', () => {
  const shades = arrowShades('#2F6FE8');

  it('lightens the colour in two steps', () => {
    expect(shades.base).toBe('#2F6FE8');
    expect(shades.light).not.toBe(shades.base);
    expect(shades.highlight).not.toBe(shades.light);
  });

  it('shows the lightest shade for the active arrow, then the selected ones', () => {
    expect(arrowShade(shades, { active: true, selected: true })).toBe(
      shades.highlight,
    );
    expect(arrowShade(shades, { active: false, selected: true })).toBe(
      shades.light,
    );
    expect(arrowShade(shades, { active: false, selected: false })).toBe(
      shades.base,
    );
  });
});
