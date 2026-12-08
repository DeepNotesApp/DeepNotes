// Checks the screenshot scenes without a browser or Docker (needs `pnpm
// install` and the packages built, unlike the rest of this folder):
// `node e2e/browser/selftest-scene.js` (scripts/test-integration.sh runs it)
//
//  1. what scene.js encrypts is read back by the app's own crypto package, with
//     the app's own key and context, so the format cannot drift unnoticed;
//  2. every document is valid for the editor's real schema (a typo in a node or
//     mark name would only show up in CI otherwise);
//  3. every index in a scene points at something;
//  4. the pictures on the homepage were taken from these scenes.
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '../..');
// The editor's packages belong to the client, the others are hoisted to the root
const paths = [path.join(root, 'apps/client'), root];
const req = (name) => require(require.resolve(name, { paths }));

const { getSchema, Node: TiptapNode } = req('@tiptap/core');
const StarterKit = req('@tiptap/starter-kit').default;
const Highlight = req('@tiptap/extension-highlight').default;
const Underline = req('@tiptap/extension-underline').default;
const TaskList = req('@tiptap/extension-task-list').default;
const { Node } = req('prosemirror-model');
const { unpack } = req('msgpackr');
const { wrapSymmetricKey } = req('@stdlib/crypto');
const { base64ToBytes } = req('@stdlib/base64');

// scene.js loads its packages the way the browser image has them: by name
process.env.NODE_PATH = path.join(root, 'apps/client/node_modules');
require('module').Module._initPaths();

const { encodeClipboard, fingerprint } = require('./scene');
const scenes = require('./scenes');

// The app's own task item (features/text-editor/task-item.ts) is TypeScript:
// this is the part of it that shapes the schema
const TaskItem = TiptapNode.create({
  name: 'taskItem',
  content: 'paragraph block*',
  addAttributes: () => ({ checked: { default: false } }),
});

// The extensions that the scenes use, with the options of
// apps/client/src/features/text-editor/tiptap/extensions.ts that change the schema
const schema = getSchema([
  StarterKit.configure({ history: false, heading: { levels: [1, 2, 3] } }),
  Underline,
  Highlight,
  TaskList,
  TaskItem,
]);

// Same key as CLIPBOARD_KEY in the app, read from the source so that a
// change there fails here
const source = fs.readFileSync(
  path.join(root, 'apps/client/src/features/canvas/elems/clipboard-codec.ts'),
  'utf8',
);
const keyBytes = JSON.parse(
  '[' +
    source
      .match(/CLIPBOARD_KEY = new Uint8Array\(\[([^\]]*)\]/)[1]
      .replace(/,\s*$/, '') +
    ']',
);

(async () => {
  for (const [name, scene] of Object.entries(scenes)) {
    const encoded = await encodeClipboard(scene);
    const decoded = unpack(
      wrapSymmetricKey(new Uint8Array(keyBytes)).decrypt(
        base64ToBytes(encoded),
        { padding: true, associatedData: { context: 'Clipboard' } },
      ),
    );

    assert.deepStrictEqual(decoded, JSON.parse(JSON.stringify(scene)));

    const reachable = new Set(scene.root.noteIdxs);
    const stack = [...scene.root.noteIdxs];

    while (stack.length > 0) {
      for (const child of scene.notes[stack.pop()].noteIdxs ?? []) {
        assert(!reachable.has(child), `${name}: note ${child} is listed twice`);
        reachable.add(child);
        stack.push(child);
      }
    }

    assert.strictEqual(
      reachable.size,
      scene.notes.length,
      `${name}: some notes belong to no region`,
    );

    for (const note of scene.notes) {
      Node.fromJSON(schema, note.head.value).check();
    }

    for (const arrow of scene.arrows) {
      assert(scene.notes[arrow.source] && scene.notes[arrow.target]);
    }

    console.log(
      `ok   ${name}: ${scene.notes.length} notes, ${scene.arrows.length} arrows, ${encoded.length} chars`,
    );
  }

  const pictures = path.join(root, 'apps/client/public/screenshots');
  const manifest = require(path.join(pictures, 'manifest.json'));
  const retake =
    'run the "Homepage screenshots" workflow and commit its pictures and manifest.json (see e2e/screenshots.sh)';

  assert.strictEqual(
    manifest.scenes,
    fingerprint(scenes),
    `the scenes changed since the homepage pictures were taken: ${retake}`,
  );
  // A run of only one theme would leave the other one's pictures behind
  assert.deepStrictEqual(
    manifest.images.map((image) => image.file).sort(),
    fs
      .readdirSync(pictures)
      .filter((file) => file.endsWith('.webp'))
      .sort(),
    `the manifest does not list every homepage picture: ${retake}`,
  );
  console.log('ok   the homepage pictures match the scenes');
})().catch((error) => {
  console.error('FAIL', error.message);
  process.exit(1);
});
