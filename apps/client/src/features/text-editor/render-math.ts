import katex from 'katex';

/**
 * A formula in a note is typed by whoever can edit the page (and may arrive in
 * a pasted or imported note), and every viewer's browser renders it. KaTeX has
 * no size limit by default, so `\rule{999999em}{999999em}` makes an element a
 * million em tall and the page unusable for everyone who opens it. Nothing in
 * a note needs more than this many em in one dimension.
 */
export const MAX_FORMULA_SIZE_EM = 50;

export function renderMath(input: string, displayMode: boolean): string {
  return katex.renderToString(input, {
    throwOnError: false,
    strict: false,
    displayMode,
    output: 'html',
    maxSize: MAX_FORMULA_SIZE_EM,
    // The default, written down: a macro that calls itself stops here
    maxExpand: 1000,
    // The default, written down: no \href, \includegraphics or \htmlId
    trust: false,
  });
}
