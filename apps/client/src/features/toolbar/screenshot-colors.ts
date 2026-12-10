// html2canvas reads only rgb() and hsl() colors, but the browser reports ours
// as color(srgb ...) wherever the CSS mixes them with color-mix(), and throws
// on those. So the copy of the page that it draws gets them rewritten.

/** The color properties that html2canvas reads. */
const PROPERTIES = [
  'background-color',
  'background-image',
  'border-top-color',
  'border-right-color',
  'border-bottom-color',
  'border-left-color',
  'color',
  'text-decoration-color',
  'text-shadow',
  '-webkit-text-stroke-color',
];

const MODERN_COLOR = /(?<![\w-])(?:color-mix|color|oklab|oklch|lab|lch)\(/g;

/** `value` with each color that html2canvas cannot read put through `toRgba`. */
export function replaceModernColors(
  value: string,
  toRgba: (color: string) => string,
): string {
  let result = '';
  let copied = 0;

  for (const match of value.matchAll(MODERN_COLOR)) {
    const start = match.index ?? 0;

    // Inside one already replaced
    if (start < copied) {
      continue;
    }

    let depth = 1;
    let end = start + match[0].length;

    for (; end < value.length && depth > 0; end++) {
      depth += value[end] === '(' ? 1 : value[end] === ')' ? -1 : 0;
    }

    result += value.slice(copied, start) + toRgba(value.slice(start, end));
    copied = end;
  }

  return result + value.slice(copied);
}

/** The browser's own conversion: paints a pixel and reads it back. */
function pixelConverter() {
  const canvas = document.createElement('canvas');

  canvas.width = 1;
  canvas.height = 1;

  const context = canvas.getContext('2d', { willReadFrequently: true });

  if (context == null) {
    throw new Error('The browser cannot draw on a canvas');
  }

  return (color: string) => {
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = color;
    context.fillRect(0, 0, 1, 1);

    const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;

    return `rgba(${r}, ${g}, ${b}, ${a / 255})`;
  };
}

/** For html2canvas's `onclone`: rewrites the colors under `root`, in place. */
export function makeColorsReadable(clone: Document, root: HTMLElement) {
  const toRgba = pixelConverter();
  const view = clone.defaultView;

  if (view == null) {
    return;
  }

  for (const elem of [
    clone.documentElement,
    clone.body,
    root,
    ...root.querySelectorAll<HTMLElement>('*'),
  ]) {
    const style = view.getComputedStyle(elem);

    for (const property of PROPERTIES) {
      const value = style.getPropertyValue(property);
      const readable = replaceModernColors(value, toRgba);

      if (readable !== value) {
        // A transition would leave the old form in place for a while
        elem.style.setProperty('transition', 'none', 'important');
        elem.style.setProperty(property, readable, 'important');
      }
    }
  }
}
