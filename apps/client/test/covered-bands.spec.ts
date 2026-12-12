import { describe, expect, it } from 'vitest';

import type { CanvasDom } from '../src/features/canvas/dom';
import { getCoveredBands } from '../src/features/canvas/space/display';

const domRect = (left: number, top: number, right: number, bottom: number) =>
  ({ left, top, right, bottom }) as DOMRect;

/** A display from (100, 50), `width` by 600, with these controls over it. */
function bands(width: number, controls: Record<string, DOMRect[]>) {
  const elem = (rect: DOMRect) => ({ getBoundingClientRect: () => rect });

  const dom = {
    query: () => elem(domRect(100, 50, 100 + width, 650)),
    queryAll: (selector: string) => (controls[selector] ?? []).map(elem),
  } as unknown as CanvasDom;

  return getCoveredBands(dom);
}

const top = '[data-covers-canvas="top"]';
const bottom = '[data-covers-canvas="bottom"]';

describe('getCoveredBands', () => {
  it('measures each band from its own edge of the display', () => {
    expect(
      bands(400, {
        [top]: [domRect(112, 58, 488, 98)],
        [bottom]: [domRect(240, 598, 488, 638)],
      }),
    ).toEqual({ top: 48, bottom: 52 });
  });

  it('ignores controls off to a side of the middle', () => {
    expect(
      bands(1200, {
        [top]: [domRect(500, 58, 900, 98)],
        [bottom]: [domRect(1040, 598, 1288, 638)],
      }),
    ).toEqual({ top: 48, bottom: 0 });
  });

  it('ignores what is not laid out', () => {
    expect(bands(400, { [top]: [domRect(0, 0, 0, 0)] })).toEqual({
      top: 0,
      bottom: 0,
    });
  });

  it('is nothing when nothing floats over the display', () => {
    expect(bands(400, {})).toEqual({ top: 0, bottom: 0 });
  });
});
