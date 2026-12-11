import {
  MAX_FORMULA_SIZE_EM,
  renderMath,
} from 'src/features/text-editor/render-math';
import { describe, expect, it } from 'vitest';

const sizesIn = (html: string) =>
  [...html.matchAll(/(?:height|width|margin-[a-z]+|bottom):(-?[\d.]+)em/g)].map(
    (m) => Math.abs(Number(m[1])),
  );

describe('renderMath', () => {
  it('renders a formula', () => {
    expect(renderMath('x^2', false)).toContain('katex');
    expect(renderMath('x^2', true)).toContain('katex-display');
  });

  it('clips what would make an element enormous', () => {
    for (const evil of [
      '\\rule{999999em}{999999em}',
      '\\rule{1pt}{1e9em}',
      'x\\hspace{1e9em}y',
      '\\raisebox{1e9em}{x}',
    ]) {
      const sizes = sizesIn(renderMath(evil, false));

      expect(Math.max(0, ...sizes), evil).toBeLessThanOrEqual(
        MAX_FORMULA_SIZE_EM,
      );
    }
  });

  it('stops a macro that calls itself, and shows the text instead of throwing', () => {
    const html = renderMath('\\def\\a{\\a\\a}\\a', false);

    expect(html.length).toBeLessThan(5000);
  });

  it('does not let a formula make a link or load a picture', () => {
    const html = renderMath(
      '\\href{https://example.com}{x}\\includegraphics{https://example.com/a.png}',
      false,
    );

    expect(html).not.toContain('<a ');
    expect(html).not.toContain('<img');
  });
});
