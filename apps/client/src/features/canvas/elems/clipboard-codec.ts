import { cipherContext } from '@deeplib/misc';
/**
 * What copying puts on the clipboard, and how it is read back.
 *
 * The text is the serialized notes, packed and encrypted with a key that ships
 * in the app. That is a seal, not a secret: it tells our own clipboards from
 * other text, and anyone can build one. So what comes out of `decode` is
 * untrusted input: `Serialization.deserialize` checks it before writing.
 * Needs libsodium to be ready (`sodium.ready`).
 */
import { base64ToBytes, bytesToBase64 } from '@stdlib/base64';
import { wrapSymmetricKey } from '@stdlib/crypto';
import { pack, unpack } from 'msgpackr';

import type { ISerialObjectInput, ISerialObjectOutput } from '../serialization';
import { ISerialObject } from '../serialization';

export const CLIPBOARD_KEY = new Uint8Array([
  69, 81, 22, 76, 49, 33, 121, 37, 173, 129, 122, 252, 249, 34, 8, 159, 139,
  239, 81, 9, 54, 150, 47, 180, 154, 134, 236, 198, 23, 130, 39, 195,
]);

const ENCRYPTION_OPTIONS = {
  padding: true,
  associatedData: cipherContext('Clipboard'),
} as const;

export function encodeClipboard(serialObj: ISerialObjectInput): string {
  return bytesToBase64(
    wrapSymmetricKey(CLIPBOARD_KEY).encrypt(
      pack(serialObj),
      ENCRYPTION_OPTIONS,
    ),
  );
}

/**
 * Throws if the text is not something we copied (wrong key, damaged, or not
 * serialized notes). `allowJson` also takes plain JSON, to paste by hand while
 * developing.
 */
export function decodeClipboard(
  text: string,
  options: { allowJson?: boolean } = {},
): ISerialObjectOutput {
  const data =
    options.allowJson && text.startsWith('{')
      ? JSON.parse(text)
      : unpack(
          wrapSymmetricKey(CLIPBOARD_KEY).decrypt(
            base64ToBytes(text),
            ENCRYPTION_OPTIONS,
          ),
        );

  return ISerialObject().parse(data);
}

/**
 * Moves the notes that sit straight in the copied region (their positions are
 * relative to that region; the ones inside them move along).
 */
export function shiftRootNotes(
  serialObj: ISerialObjectOutput,
  offset: { x: number; y: number },
) {
  for (const noteIndex of serialObj.root.noteIdxs) {
    const note = serialObj.notes[noteIndex];

    if (note == null) {
      throw new Error(`Invalid note index: ${noteIndex}`);
    }

    note.pos.x += offset.x;
    note.pos.y += offset.y;
  }
}
