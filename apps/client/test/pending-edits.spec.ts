import 'fake-indexeddb/auto';

import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';

import {
  createPendingEdits,
  PENDING_EDITS_KEPT_MS,
} from '../src/features/canvas/collab/pending-edits';

const edit = (
  id: string,
  changes: { owner?: string; pageId?: string; savedAt?: number } = {},
) => ({
  id,
  owner: 'me',
  pageId: 'p1',
  data: new Uint8Array([id.charCodeAt(0)]),
  savedAt: Date.now(),
  ...changes,
});

describe('the changes kept in the browser', () => {
  it('are those of one user on one page, oldest first, across visits', async () => {
    const factory = new IDBFactory();
    const edits = createPendingEdits(factory);
    const now = Date.now();

    await edits.put(edit('b', { savedAt: now }));
    await edits.put(edit('a', { savedAt: now - 1000 }));
    await edits.put(edit('c', { pageId: 'p2' }));
    await edits.put(edit('d', { owner: 'someone else' }));

    const found = await createPendingEdits(factory).ofPage('me', 'p1');

    expect(found.map(({ id }) => id)).toEqual(['a', 'b']);
    expect([...found[0]!.data]).toEqual([97]);

    await edits.remove('a');

    expect((await edits.ofPage('me', 'p1')).map(({ id }) => id)).toEqual(['b']);
  });

  it('are given up after a month', async () => {
    const edits = createPendingEdits(new IDBFactory());

    await edits.put(
      edit('a', { savedAt: Date.now() - PENDING_EDITS_KEPT_MS - 1000 }),
    );
    await edits.put(edit('b'));

    expect((await edits.ofPage('me', 'p1')).map(({ id }) => id)).toEqual(['b']);
  });
});
