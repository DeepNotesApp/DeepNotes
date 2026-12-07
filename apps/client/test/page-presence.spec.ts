import { afterEach, describe, expect, it, vi } from 'vitest';
import { reactive } from 'vue';
import * as Y from 'yjs';

import type { PageCollab } from '../src/features/canvas/collab/collab';
import { PagePresence } from '../src/features/canvas/collab/presence';

const presences: PagePresence[] = [];

function createPresence({ isPublic = false } = {}) {
  const group = reactive({ isPublic, memberName: 'Ada' });
  const presence = new PagePresence({
    collab: {
      doc: new Y.Doc(),
      page: { groupId: 'group' },
      env: {
        userId: () => 'user',
        isGroupPublic: () => group.isPublic,
        groupMemberName: () => group.memberName,
      },
    } as unknown as PageCollab,
  });

  presences.push(presence);
  presence.setup();

  return { presence, group, awareness: presence.awareness };
}

/** What the connection does when it goes off. */
function goOffline(presence: PagePresence) {
  presence.awareness.setLocalState(null);
}

afterEach(() => {
  for (const presence of presences.splice(0)) {
    presence.destroy();
    presence.awareness.destroy();
  }
});

describe('PagePresence', () => {
  it('says who the user is', () => {
    const { awareness } = createPresence();

    expect(awareness.getLocalState()?.user).toMatchObject({
      id: 'user',
      name: 'Ada',
    });
  });

  it("keeps the editor's cursor when the name changes", async () => {
    const { awareness, group } = createPresence();

    awareness.setLocalStateField('cursor', { anchor: 1, head: 1 });
    group.memberName = 'Grace';

    await vi.waitFor(() =>
      expect(awareness.getLocalState()?.user.name).toBe('Grace'),
    );
    expect(awareness.getLocalState()?.cursor).toEqual({ anchor: 1, head: 1 });
  });

  it('writes nothing while offline, and the latest name when back', async () => {
    const { presence, awareness, group } = createPresence();

    goOffline(presence);
    group.memberName = 'Grace';
    await Promise.resolve();

    expect(awareness.getLocalState()).toBeNull();

    presence.restoreLocalState();

    expect(awareness.getLocalState()?.user.name).toBe('Grace');
  });

  it('keeps one made-up identity on a public page', async () => {
    const { awareness, group } = createPresence({ isPublic: true });
    const first = awareness.getLocalState()?.user;

    group.isPublic = false;
    await vi.waitFor(() =>
      expect(awareness.getLocalState()?.user.id).toBe('user'),
    );

    group.isPublic = true;
    await vi.waitFor(() =>
      expect(awareness.getLocalState()?.user).toEqual(first),
    );
  });
});
