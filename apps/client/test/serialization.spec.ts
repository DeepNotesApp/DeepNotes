import { describe, expect, it } from 'vitest';

import { createFakePage } from './support/fake-page';

const doc = (text: string) => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});

/** Drops what legitimately differs after a paste: the stamp, empty `content`. */
const normalized = (serial: object) =>
  JSON.parse(
    JSON.stringify(serial, (key, value) =>
      key === 'createdAt' || (key === 'content' && value?.length === 0)
        ? undefined
        : value,
    ),
  );

describe('serialization', () => {
  it('round-trips a note: its text and settings come back', () => {
    const fake = createFakePage();

    fake.addNote({
      head: doc('Hello'),
      collab: { link: '/pages/abc', pos: { x: 10, y: 20 }, readOnly: true },
    });

    const serial = fake.serialization.serialize(fake.page.react as any);

    expect(serial.notes).toHaveLength(1);
    expect(serial.root.noteIdxs).toEqual([0]);
    expect(serial.notes[0].head.value).toEqual(doc('Hello'));
    expect(serial.notes[0].link).toBe('/pages/abc');
    expect(serial.notes[0].pos).toEqual({ x: 10, y: 20 });

    // Paste it into a second, empty page
    const other = createFakePage();

    const pasted = other.serialization.deserialize(serial, other.page as any);

    expect(pasted.notes).toHaveLength(1);

    const copy = other.store.notes[pasted.notes[0].id];

    expect(copy.link).toBe('/pages/abc');
    expect(copy.readOnly).toBe(true);
    expect(copy.pos).toEqual({ x: 10, y: 20 });
    expect(copy.regionId).toBe('page');
    expect(other.page.react.collab.noteIds).toEqual([pasted.notes[0].id]);

    // ... and serializing the copy gives the same thing, but for the stamp
    // of when it was pasted
    const again = other.serialization.serialize(other.page.react as any);

    expect(again.notes[0].createdAt).toBeGreaterThan(0);
    expect(normalized(again)).toEqual(normalized(serial));
  });

  it('gives pasted notes ids of their own, so a note can be pasted twice', () => {
    const fake = createFakePage();

    const id = fake.addNote({ head: doc('A') });

    const serial = fake.serialization.serialize(fake.page.react as any);

    const first = fake.serialization.deserialize(serial, fake.page as any);
    const second = fake.serialization.deserialize(serial, fake.page as any);

    const ids = [id, first.notes[0].id, second.notes[0].id];

    expect(new Set(ids).size).toBe(3);
    expect(fake.page.react.collab.noteIds).toEqual(ids);
  });

  it('keeps nesting: notes inside a container stay inside it', () => {
    const fake = createFakePage();

    const parent = fake.addNote({
      head: doc('parent'),
      collab: { container: { enabled: true } },
    });
    fake.addNote({ head: doc('child 1'), regionId: parent });
    fake.addNote({ head: doc('child 2'), regionId: parent });

    const serial = fake.serialization.serialize(fake.page.react as any);

    expect(serial.notes).toHaveLength(3);
    expect(serial.root.noteIdxs).toEqual([0]);
    expect(serial.notes[0].noteIdxs).toEqual([1, 2]);

    const other = createFakePage();
    const pasted = other.serialization.deserialize(serial, other.page as any);

    const copy = other.store.notes[pasted.notes[0].id];

    expect(copy.noteIds).toHaveLength(2);

    for (const childId of copy.noteIds) {
      expect(other.store.notes[childId].regionId).toBe(pasted.notes[0].id);
    }
  });

  it('keeps arrows between the notes it copies, and drops arrows to others', () => {
    const fake = createFakePage();

    const a = fake.addNote({ head: doc('a') });
    const b = fake.addNote({ head: doc('b') });
    const outside = fake.addNote({ head: doc('outside') });

    fake.addArrow(a, b);
    fake.addArrow(a, outside);

    // Copy only a and b
    const serial = fake.serialization.serialize({
      notes: [fake.noteOf(a), fake.noteOf(b)],
      arrows: [],
    } as any);

    expect(serial.notes).toHaveLength(2);
    // The arrow to the note outside the copy is dropped, the other is kept
    // (arrows are found through their notes)
    expect(serial.arrows).toHaveLength(1);
    expect(serial.arrows[0].source).toBe(0);
    expect(serial.arrows[0].target).toBe(1);

    const other = createFakePage();
    const pasted = other.serialization.deserialize(serial, other.page as any);

    // Both notes lived in the page, so the arrow goes where they are pasted
    // (an arrow in a plain note's own region would not be drawn)
    expect(pasted.arrows).toHaveLength(1);

    const [pastedA, pastedB] = pasted.notes.map((note) => note.id);
    const arrow = other.store.arrows[pasted.arrows[0].id];

    expect(arrow.source).toBe(pastedA);
    expect(arrow.target).toBe(pastedB);
    expect(arrow.regionId).toBe('page');
    expect(other.page.react.collab.arrowIds).toEqual([pasted.arrows[0].id]);
    expect(Object.keys(other.store.arrows)).toHaveLength(1);
  });

  it('keeps an arrow inside the container it was in', () => {
    const fake = createFakePage();

    const container = fake.addNote({
      head: doc('container'),
      collab: { container: { enabled: true } },
    });
    const a = fake.addNote({ head: doc('a'), regionId: container });
    const b = fake.addNote({ head: doc('b'), regionId: container });

    fake.addArrow(a, b, container);

    const serial = fake.serialization.serialize({
      notes: [fake.noteOf(container)],
      arrows: [],
    } as any);

    expect(serial.arrows).toHaveLength(1);

    const other = createFakePage();
    const pasted = other.serialization.deserialize(serial, other.page as any);

    // Nothing at the top level: the arrow is in the pasted container
    expect(pasted.arrows).toHaveLength(0);

    const pastedContainer = pasted.notes[0].id;
    const arrowIds = other.store.notes[pastedContainer].arrowIds;

    expect(arrowIds).toHaveLength(1);
    expect(other.store.arrows[arrowIds[0]].regionId).toBe(pastedContainer);
  });

  it('stamps pasted notes as new, whatever the originals were', () => {
    const fake = createFakePage();

    fake.addNote({
      head: doc('a'),
      collab: { createdAt: 1, editedAt: 2, movedAt: 3, movable: false },
    });

    const serial = fake.serialization.serialize(fake.page.react as any);

    const other = createFakePage();
    const pasted = other.serialization.deserialize(serial, other.page as any);
    const copy = other.store.notes[pasted.notes[0].id];

    expect(copy.createdAt).toBeGreaterThan(1);
    expect(copy.editedAt ?? null).toBeNull();
    expect(copy.movedAt ?? null).toBeNull();
    expect(copy.movable ?? true).toBe(true);
  });

  it('inserts at the requested index', () => {
    const fake = createFakePage();

    const first = fake.addNote({ head: doc('first') });
    const last = fake.addNote({ head: doc('last') });

    const serial = fake.serialization.serialize({
      notes: [fake.noteOf(first)],
      arrows: [],
    } as any);

    const pasted = fake.serialization.deserialize(serial, fake.page as any, 1);

    expect(fake.page.react.collab.noteIds).toEqual([
      first,
      pasted.notes[0].id,
      last,
    ]);
  });
});

describe('deserializing input that was not made by us (a pasted clipboard)', () => {
  const note = { head: { value: doc('x') } };

  it.each([
    [
      'a note index that does not exist',
      { root: { noteIdxs: [0, 5] }, notes: [note] },
    ],
    [
      'a note listed in two places',
      { root: { noteIdxs: [0, 0] }, notes: [note] },
    ],
    ['a negative index', { root: { noteIdxs: [-1] }, notes: [note] }],
    [
      'an arrow to a note that does not exist',
      {
        root: { noteIdxs: [0], arrowIdxs: [0] },
        notes: [note],
        arrows: [{ source: 0, target: 9 }],
      },
    ],
    [
      'an arrow index that does not exist',
      { root: { noteIdxs: [0], arrowIdxs: [3] }, notes: [note] },
    ],
  ])('writes nothing to the page for %s', (_name, input) => {
    const fake = createFakePage();
    const before = fake.page.react.collab.noteIds.length;

    expect(() =>
      fake.serialization.deserialize(input as any, fake.page as any),
    ).toThrow();

    expect(fake.page.react.collab.noteIds).toHaveLength(before);
    expect(Object.keys(fake.store.notes)).toHaveLength(0);
    expect(Object.keys(fake.store.arrows)).toHaveLength(0);
  });
});
