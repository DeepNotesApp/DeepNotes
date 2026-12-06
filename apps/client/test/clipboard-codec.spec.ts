import { base64ToBytes, bytesToBase64 } from '@stdlib/base64';
import { wrapSymmetricKey } from '@stdlib/crypto';
import { pack } from 'msgpackr';
import sodium from 'libsodium-wrappers-sumo';
import { beforeAll, describe, expect, it } from 'vitest';

import {
  CLIPBOARD_KEY,
  decodeClipboard,
  encodeClipboard,
  shiftRootNotes,
} from '../src/features/canvas/elems/clipboard-codec';
import { ISerialObject } from '../src/features/canvas/serialization';

const doc = (text: string) => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});

const sample = () =>
  ISerialObject().parse({
    root: { noteIdxs: [0] },
    notes: [{ pos: { x: 10, y: 20 }, head: { value: doc('Hello') } }],
  });

beforeAll(async () => {
  await sodium.ready;
});

describe('clipboard codec', () => {
  it('reads back what it wrote', () => {
    const text = encodeClipboard(sample());

    expect(decodeClipboard(text)).toEqual(sample());
  });

  it('writes text that can sit on the clipboard (base64), and not the notes in the clear', () => {
    const text = encodeClipboard(sample());

    expect(text).toMatch(/^[A-Za-z0-9+/_-]+=*$/);
    expect(text).not.toContain('Hello');
    expect(atob(text.replace(/-/g, '+').replace(/_/g, '/'))).not.toContain(
      'Hello',
    );
  });

  it('makes a different text each time (a fresh nonce)', () => {
    expect(encodeClipboard(sample())).not.toBe(encodeClipboard(sample()));
  });

  it('refuses text that is not ours', () => {
    expect(() => decodeClipboard('hello world')).toThrow();
    expect(() => decodeClipboard('')).toThrow();
    expect(() => decodeClipboard(JSON.stringify(sample()))).toThrow();
  });

  it('refuses text that was damaged', () => {
    const bytes = base64ToBytes(encodeClipboard(sample()));

    bytes[bytes.length - 1] ^= 1;
    expect(() => decodeClipboard(bytesToBase64(bytes))).toThrow();

    expect(() =>
      decodeClipboard(bytesToBase64(bytes.slice(0, bytes.length - 5))),
    ).toThrow();
  });

  it('refuses text sealed for another purpose', () => {
    const other = bytesToBase64(
      wrapSymmetricKey(CLIPBOARD_KEY).encrypt(pack(sample()), {
        padding: true,
        associatedData: { context: 'Something else' },
      }),
    );

    expect(() => decodeClipboard(other)).toThrow();
  });

  it('refuses sealed data that is not serialized notes', () => {
    const notNotes = bytesToBase64(
      wrapSymmetricKey(CLIPBOARD_KEY).encrypt(pack({ root: 'x', notes: 3 }), {
        padding: true,
        associatedData: { context: 'Clipboard' },
      }),
    );

    expect(() => decodeClipboard(notNotes)).toThrow();
  });

  it('takes plain JSON only when told to (development)', () => {
    const json = JSON.stringify(sample());

    expect(decodeClipboard(json, { allowJson: true })).toEqual(sample());
    expect(() => decodeClipboard(json)).toThrow();
    expect(() => decodeClipboard('{"root":', { allowJson: true })).toThrow();
  });
});

describe('shiftRootNotes', () => {
  it('moves the notes of the copied region, not the ones inside them', () => {
    const obj = ISerialObject().parse({
      root: { noteIdxs: [0] },
      notes: [
        { pos: { x: 10, y: 20 }, noteIdxs: [1] },
        { pos: { x: 1, y: 2 } },
        { pos: { x: 500, y: 500 } },
      ],
    });

    shiftRootNotes(obj, { x: -10, y: 5 });

    expect(obj.notes[0].pos).toEqual({ x: 0, y: 25 });
    expect(obj.notes[1].pos).toEqual({ x: 1, y: 2 });
    expect(obj.notes[2].pos).toEqual({ x: 500, y: 500 });
  });

  it('copying then pasting at the same spot gives back the same positions', () => {
    const obj = sample();

    shiftRootNotes(obj, { x: -3.5, y: -7.25 });
    shiftRootNotes(obj, { x: 3.5, y: 7.25 });

    expect(obj.notes[0].pos).toEqual({ x: 10, y: 20 });
  });

  it('refuses an index that is not a note', () => {
    const obj = sample();
    obj.root.noteIdxs.push(9);

    expect(() => shiftRootNotes(obj, { x: 1, y: 1 })).toThrow(
      'Invalid note index',
    );
  });
});
