// Text must stay readable in both themes. Reads the real tokens.css.
import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(
  path.resolve(__dirname, '../src/css/tokens.css'),
  'utf8',
);

function block(selector: string) {
  const match = css.match(
    new RegExp(
      `(?:^|\\n)${selector.replace('.', '\\.')}\\s*\\{([\\s\\S]*?)\\n\\}`,
    ),
  );

  if (match == null) {
    throw new Error(`No ${selector} block in tokens.css`);
  }

  return Object.fromEntries(
    [...match[1].matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)].map((m) => [
      m[1],
      m[2],
    ]),
  );
}

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));

  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);

  return (hi + 0.05) / (lo + 0.05);
}

const NOTE_COLORS = [
  'grey',
  'red',
  'brown',
  'orange',
  'yellow',
  'green',
  'teal',
  'sky',
  'blue',
  'violet',
  'purple',
  'pink',
];

// [text token, background token, minimum ratio]
const PAIRS: [string, string, number][] = [
  ['foreground', 'background', 7],
  ['card-foreground', 'card', 7],
  ['popover-foreground', 'popover', 7],
  ['primary-foreground', 'primary', 4.5],
  ['secondary-foreground', 'secondary', 7],
  ['muted-foreground', 'muted', 4.5],
  ['muted-foreground', 'background', 4.5],
  ['muted-foreground', 'sidebar', 4.5],
  ['muted-foreground', 'canvas', 4.5],
  ['accent-foreground', 'accent', 4.5],
  ['destructive-foreground', 'destructive', 4.5],
  ['sidebar-foreground', 'sidebar', 7],
  ['link', 'background', 4.5],
  ['link', 'sidebar', 4.5],
  ['success', 'background', 3],
  ['warning', 'background', 3],
  ['info', 'background', 3],
  ['destructive', 'background', 3],
  // Focus rings and input borders are non-text UI: WCAG asks 3:1
  ['ring', 'background', 3],
  ['input', 'background', 1.5],
  // The outline of a checkbox is all that shows it: also in menus and dialogs
  ['check', 'background', 3],
  ['check', 'popover', 3],
  ['check', 'sidebar', 3],
  ['check', 'card', 3],
  // Every note color carries the note's text and its links
  ...NOTE_COLORS.flatMap((color): [string, string, number][] => [
    ['note-fg', `note-${color}`, 7],
    ['note-link', `note-${color}`, 4.5],
  ]),
];

describe('theme contrast', () => {
  const themes = {
    light: { ...block(':root') },
    dark: { ...block(':root'), ...block('.dark') },
  };

  for (const [name, tokens] of Object.entries(themes)) {
    it(`${name}: every token pair is readable`, () => {
      for (const [fg, bg, min] of PAIRS) {
        expect(tokens[fg], `${fg} is defined`).toBeDefined();
        expect(tokens[bg], `${bg} is defined`).toBeDefined();

        const ratio = contrast(tokens[fg], tokens[bg]);

        expect(
          ratio,
          `${name}: ${fg} on ${bg} is ${ratio.toFixed(2)}, needs ${min}`,
        ).toBeGreaterThanOrEqual(min);
      }
    });
  }

  it('defines the same tokens in both themes', () => {
    const light = Object.keys(block(':root')).filter(
      (name) => !name.startsWith('z-') && !name.startsWith('radius'),
    );
    const dark = Object.keys(block('.dark'));

    expect(light.sort()).toEqual(dark.sort());
  });
});
