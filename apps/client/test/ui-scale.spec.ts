// The interface has one scale for text and one for corners (css/tailwind.css and
// css/tokens.css). A size written by hand is how screens drift apart: this reads
// every template, class and style for them.
import { readdirSync, readFileSync, statSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

const SRC = path.resolve(__dirname, '../src');

// What is written on the canvas is measured in the canvas's own units
const CONTENT = ['features/canvas/', 'features/text-editor/'];

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);

    return statSync(full).isDirectory()
      ? files(full)
      : /\.(ts|vue|css)$/.test(name)
      ? [full]
      : [];
  });
}

const sources = files(SRC)
  .map((file) => ({
    file: path.relative(SRC, file).replaceAll(path.sep, '/'),
    text: readFileSync(file, 'utf8'),
  }))
  .filter(({ file }) => !CONTENT.some((dir) => file.startsWith(dir)));

/** Where the pattern is found, as "file:line text" */
function find(pattern: RegExp, except: string[] = []) {
  return sources
    .filter(({ file }) => !except.includes(file))
    .flatMap(({ file, text }) =>
      text
        .split('\n')
        .flatMap((line, index) =>
          pattern.test(line) ? [`${file}:${index + 1} ${line.trim()}`] : [],
        ),
    );
}

describe('the scale of the interface', () => {
  it('has no text size of its own in a style', () => {
    // `em` follows the text around it, and `clamp()` the width of the screen
    expect(find(/font-size:\s*[\d.]+(px|rem|pt)/)).toEqual([]);
  });

  it('has no corner of its own in a style', () => {
    // A circle or a pill is not a corner
    expect(
      find(/border-radius:\s*(?!999|50%)([\d.]+(px|rem|em)|calc)/),
    ).toEqual([]);
  });

  it('has no text size or corner of its own in a class', () => {
    expect(find(/\b(text|rounded(-[a-z]+)?)-\[(?!var|color)[\d.]/)).toEqual([]);
  });

  it('finds what it looks for', () => {
    expect(find(/font-size:/).length).toBeGreaterThan(0);
  });
});
