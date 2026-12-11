import { describe, expect, it } from 'vitest';

import { fileForPastedImage } from '../src/features/text-editor/pasted-files';

const png = { type: 'image/png', name: 'a' };

describe('fileForPastedImage', () => {
  it('takes the file when there is one image and one file', () => {
    expect(fileForPastedImage([{ type: 'text/html' }, png], 1)).toBe(png);
  });

  it('leaves every image to its own address when there are several', () => {
    expect(fileForPastedImage([png], 3)).toBeUndefined();
    expect(fileForPastedImage([png, png], 1)).toBeUndefined();
  });

  it('ignores files that are not images', () => {
    expect(fileForPastedImage([{ type: 'text/plain' }], 1)).toBeUndefined();
  });
});
