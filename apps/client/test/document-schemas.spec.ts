// What a note, an arrow and a copied page are read as. Documents and clipboards
// from any version go through these, so a change in what they fill in changes
// stored data: the snapshot pins it.
import { Y } from '@syncedstore/core';
import { nanoid } from 'nanoid';
import { describe, expect, it } from 'vitest';

import { IArrowCollab } from '../src/features/canvas/arrows/arrow-collab';
import { INoteCollab } from '../src/features/canvas/notes/note-collab';
import { IPageCollab } from '../src/features/canvas/regions/region';
import {
  INITIAL_DEFAULT_ARROW,
  INITIAL_DEFAULT_NOTE,
  ISerialArrow,
  ISerialNote,
  ISerialObject,
} from '../src/features/canvas/serial-format';

/** As plain data, with a rich text written out */
function plain(value: unknown): unknown {
  if (value instanceof Y.XmlFragment) {
    const doc = new Y.Doc();

    doc.getMap('root').set('text', value);

    return { xml: value.toString() };
  }

  if (Array.isArray(value)) {
    return value.map(plain);
  }

  if (value != null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, entry]) => [key, plain(entry)]),
    );
  }

  return value;
}

const read = (schema: { safeParse(input: unknown): any }, input: unknown) => {
  const result = schema.safeParse(input);

  return result.success ? plain(result.data) : 'refused';
};

const nothing = {};
const partly = {
  unknownKey: 1,
  head: { wrap: false, height: { expanded: '10px' } },
  body: {},
  width: {},
  container: { enabled: true },
  collapsing: {},
  color: { inherit: true },
  anchor: { y: 0 },
  pos: {},
};

describe('how stored data is read', () => {
  it('fills in what is missing, as it always has', async () => {
    const results = {
      note: [read(INoteCollab(), nothing), read(INoteCollab(), partly)],
      arrow: [
        read(IArrowCollab(), nothing),
        read(IArrowCollab(), { sourceAnchor: { x: 1, y: 2 }, unknownKey: 1 }),
      ],
      page: read(IPageCollab(), nothing),
      serialNote: [read(ISerialNote(), nothing), read(ISerialNote(), partly)],
      serialArrow: [
        read(ISerialArrow(), nothing),
        read(ISerialArrow(), { source: 0, target: { x: 1 } }),
      ],
      serialObject: [
        read(ISerialObject(), nothing),
        read(ISerialObject(), INITIAL_DEFAULT_NOTE),
      ],
      defaultArrow: read(ISerialArrow(), INITIAL_DEFAULT_ARROW),
    };

    await expect(JSON.stringify(results, null, 2)).toMatchFileSnapshot(
      './fixtures/document-schemas.json',
    );
  });

  it.each([
    ['a number where a text is expected', INoteCollab, { link: 1 }],
    ['nothing where an object is expected', INoteCollab, { color: null }],
    ['an id that is none', IPageCollab, { noteIds: ['x'] }],
    ['a list that is none', ISerialObject, { notes: {} }],
    ['half an anchor', IArrowCollab, { sourceAnchor: { x: 1 } }],
    ['not a number', INoteCollab, { zIndex: Number.NaN }],
  ])('refuses %s', (_title, schema, input) => {
    expect(read(schema(), input)).toBe('refused');
  });

  it('takes the ids of a region', () => {
    const id = nanoid();

    expect(read(IPageCollab(), { noteIds: [id] })).toMatchObject({
      noteIds: [id],
    });
  });
});
