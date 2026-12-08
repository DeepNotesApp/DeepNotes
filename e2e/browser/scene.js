// Scenes for the homepage screenshots, written as plain data, and the code that
// turns one into what the app's own "paste" understands.
//
// Why this exists: building a scene by typing and dragging took minutes (every
// note waited for the database), and said nothing the browser test does not
// already say. The app can paste a serialized selection (apps/client/src/features/
// canvas/serialization.ts), and that is a real feature that the product ships,
// so a scene is pasted: the real code creates the notes, containers and arrows,
// and the pictures stay honest.
//
// The pasted text is the one that "copy" makes (see canvas/elems/clipboard-codec.ts):
// base64( nonce + XChaCha20-Poly1305( pad( msgpack(scene) ) ) ), with a fixed
// key that is public in the client bundle (it only keeps pasted text from being
// mistaken for something else). selftest-scene.js checks this file against the
// app's own crypto package, so a change there cannot go unnoticed.
const { createHash } = require('crypto');
const sodium = require('libsodium-wrappers-sumo');
const { pack } = require('msgpackr');

// Same as CLIPBOARD_KEY in apps/client
const CLIPBOARD_KEY = new Uint8Array([
  69, 81, 22, 76, 49, 33, 121, 37, 173, 129, 122, 252, 249, 34, 8, 159, 139,
  239, 81, 9, 54, 150, 47, 180, 154, 134, 236, 198, 23, 130, 39, 195,
]);

// Same as wrapSymmetricKey(...).encrypt(..., { padding: true, associatedData })
async function encodeClipboard(scene) {
  await sodium.ready;

  const nonce = sodium.randombytes_buf(
    sodium.crypto_aead_xchacha20poly1305_ietf_NPUBBYTES,
  );
  const associatedData = JSON.stringify({
    app: 'DeepNotes',
    extra: { context: 'Clipboard' },
  });

  const ciphertext = sodium.crypto_aead_xchacha20poly1305_ietf_encrypt(
    sodium.pad(pack(scene), 8),
    associatedData,
    null,
    nonce,
    CLIPBOARD_KEY,
  );

  return Buffer.concat([nonce, ciphertext]).toString('base64');
}

// Kept in the manifest of the pictures, to tell when the scenes have changed
// since they were taken
const fingerprint = (scenes) =>
  createHash('sha256').update(JSON.stringify(scenes)).digest('hex');

// Text, as ProseMirror JSON. `text('a', 'bold')` marks it
const text = (value, ...marks) => ({
  type: 'text',
  text: value,
  ...(marks.length > 0 ? { marks: marks.map((type) => ({ type })) } : {}),
});

// Inline content: a string, or a list of strings and text() nodes
const inline = (parts) =>
  []
    .concat(parts)
    .map((part) => (typeof part === 'string' ? text(part) : part));

const paragraph = (parts) => ({ type: 'paragraph', content: inline(parts) });
const heading = (level, parts) => ({
  type: 'heading',
  attrs: { level },
  content: inline(parts),
});
const bullets = (items) => ({
  type: 'bulletList',
  content: items.map((item) => ({
    type: 'listItem',
    content: [paragraph(item)],
  })),
});
const tasks = (items) => ({
  type: 'taskList',
  content: items.map((item) => ({
    type: 'taskItem',
    attrs: { checked: false },
    content: [paragraph(item)],
  })),
});

const doc = (...blocks) => ({ type: 'doc', content: blocks });

// A note: `head` is the document in its head, `x`/`y` its position relative to
// the middle of the scene (the paste centers the whole scene on the canvas),
// `children` makes it a container, `color` is a name from colors.ts, and
// `forceColor` gives a container's color to its children.
function noteData({
  head,
  x = 0,
  y = 0,
  top,
  color,
  forceColor,
  children = [],
}) {
  return {
    head: { value: head },
    pos: { x, y },
    // Containers hang from their top edge, so a row of them lines up
    ...(top ? { anchor: { x: 0.5, y: 0 } } : {}),
    ...(color ? { color: { value: color } } : {}),
    ...(children.length > 0
      ? {
          container: {
            enabled: true,
            ...(forceColor ? { forceColorInheritance: true } : {}),
          },
        }
      : {}),
  };
}

// Turns notes (with children) and arrows ([from, to, { from: side, to: side }])
// into the serialized object of the app: notes in one flat list, regions
// pointing at their elements by position in it. Every arrow is blue, the accent
// of the homepage pictures.
function buildScene({ notes, arrows = [] }) {
  const list = [];
  const indexByKey = new Map();

  function add(spec, region) {
    const index = list.length;
    const note = noteData(spec);

    list.push(note);
    region.noteIdxs.push(index);

    if (spec.key != null) {
      if (indexByKey.has(spec.key)) {
        throw new Error(`Two notes are called "${spec.key}"`);
      }

      indexByKey.set(spec.key, index);
    }

    note.noteIdxs = [];

    for (const child of spec.children ?? []) {
      add(child, note);
    }

    if (note.noteIdxs.length === 0) {
      delete note.noteIdxs;
    }
  }

  const root = { noteIdxs: [], arrowIdxs: [] };
  const serialArrows = [];

  for (const spec of notes) {
    add(spec, root);
  }

  // Where an arrow touches a note, when it should not be left to the app
  const SIDES = {
    top: { x: 0, y: -1 },
    bottom: { x: 0, y: 1 },
    left: { x: -1, y: 0 },
    right: { x: 1, y: 0 },
  };

  for (const [from, to, sides = {}] of arrows) {
    const source = indexByKey.get(from);
    const target = indexByKey.get(to);

    if (source == null || target == null) {
      throw new Error(
        `Arrow ${from} -> ${to} points to a note that is not there`,
      );
    }

    root.arrowIdxs.push(serialArrows.length);
    serialArrows.push({
      source,
      target,
      color: 'blue',
      ...(sides.from ? { sourceAnchor: SIDES[sides.from] } : {}),
      ...(sides.to ? { targetAnchor: SIDES[sides.to] } : {}),
    });
  }

  return { root, notes: list, arrows: serialArrows };
}

module.exports = {
  buildScene,
  bullets,
  doc,
  encodeClipboard,
  fingerprint,
  heading,
  paragraph,
  tasks,
  text,
};
