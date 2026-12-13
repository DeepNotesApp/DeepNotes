import { getSchema } from '@tiptap/core';
import Image from '@tiptap/extension-image';
import StarterKit from '@tiptap/starter-kit';
import { EditorState } from 'prosemirror-state';
import { describe, expect, it } from 'vitest';

import {
  isOversizeDataUrl,
  MAX_IMAGE_BYTES,
  pastedImageFiles,
} from '../src/features/text-editor/images';
import {
  imageSources,
  replaceImageSource,
} from '../src/features/text-editor/paste-handler';

const png = { type: 'image/png' } as File;
const pdf = { type: 'application/pdf' } as File;

const clipboard = (files: File[], html = '') => ({
  files,
  getData: (type: string) => (type === 'text/html' ? html : ''),
});

describe('pastedImageFiles', () => {
  it.each([
    ['a screenshot', clipboard([png]), [png]],
    [
      'an image copied on a web page',
      clipboard([png], '<meta charset="utf-8"><img src="https://x/a.png">'),
      [png],
    ],
    [
      'spreadsheet cells, which also come as a picture',
      clipboard(
        [png],
        '<style>td{color:red}</style><table><tr><td>1</td></tr></table>',
      ),
      [],
    ],
    ['a file that is not an image', clipboard([pdf]), []],
    ['nothing', null, []],
  ])('%s', (_name, data, files) => {
    expect(pastedImageFiles(data)).toEqual(files);
  });
});

it('knows a data address that is too large', () => {
  const data = (bytes: number) =>
    `data:image/png;base64,${'a'.repeat(Math.ceil((bytes * 4) / 3))}`;

  expect(isOversizeDataUrl(data(MAX_IMAGE_BYTES - 1000))).toBe(false);
  expect(isOversizeDataUrl(data(MAX_IMAGE_BYTES + 1000))).toBe(true);
  expect(isOversizeDataUrl('https://x/a.png')).toBe(false);
});

describe('pasted images', () => {
  const schema = getSchema([StarterKit, Image]);
  const image = (src: string) => schema.nodes.image.create({ src });

  it('are replaced by their copy, wherever they are', () => {
    const doc = schema.nodes.doc.create(null, [
      image('https://x/a.png'),
      image('https://x/b.png'),
      image('https://x/a.png'),
    ]);
    let state = EditorState.create({ doc });
    const view = {
      get state() {
        return state;
      },
      dispatch: (tr: any) => (state = state.apply(tr)),
    } as any;

    expect(imageSources(doc.content)).toEqual([
      'https://x/a.png',
      'https://x/b.png',
    ]);

    replaceImageSource(view, 'https://x/a.png', 'data:image/png;base64,AA');

    expect(state.doc.content.content.map((node) => node.attrs.src)).toEqual([
      'data:image/png;base64,AA',
      'https://x/b.png',
      'data:image/png;base64,AA',
    ]);
  });
});
