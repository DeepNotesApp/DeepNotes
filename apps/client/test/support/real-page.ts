/**
 * A real `Page` with every subsystem of the canvas (selection, notes, arrows,
 * clipboard, undo...) over a real Yjs document, and a fake host (the set of pages) around it. No
 * DOM, no network. Use it to test behaviour that spans subsystems.
 */
import { enableVueBindings } from '@syncedstore/core';
import { getSchema } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import * as Vue from 'vue';

import { PageArrow } from '../../src/features/canvas/arrows/arrow';
import type { CanvasDom } from '../../src/features/canvas/dom';
import { emptyDom } from '../../src/features/canvas/dom';
import { PageNote } from '../../src/features/canvas/notes/note';
import { Page } from '../../src/features/canvas/page';

// What the app's `syncedstore` boot file does: the document drives Vue
enableVueBindings(Vue);

const schema = getSchema([StarterKit]);

const noop = () => undefined;

export function createRealPage(
  options: {
    role?: string;
    dom?: CanvasDom;
    defaultNote?: any;
    /** Left unloaded, for `page.open()` to do it. */
    unloaded?: boolean;
  } = {},
) {
  const role = options.role ?? 'owner';

  const app: any = {
    react: { page: undefined as any },
    env: {
      services: { userId: 'user-1' },
      dom: options.dom ?? emptyDom,
      tiptap: () => ({ schema }),
      createPageWebsocket: () => ({
        connect: noop,
        disconnect: noop,
        synced: Promise.resolve(),
        saveState: { connected: true, unsaved: false, tooLarge: false },
        destroy: noop,
        enableLocalAwareness: noop,
        disableLocalAwareness: noop,
      }),
      createRealtimeContext: () => ({
        hget: (prefix: string, _id: string, field: string) =>
          prefix === 'group-member' && field === 'role'
            ? role
            : prefix === 'user' && field === 'plan'
            ? 'pro'
            : undefined,
        destroy: noop,
      }),
      userId: () => 'user-1',
      groupMemberName: () => undefined,
      notifyError: () => undefined,
      pageGroupId: () => 'group-1',
      routeElemId: () => '',
      isGroupPublic: () => true,
    },
    pageCache: { bump: noop },
    defaultNote: options.defaultNote ?? {
      root: { noteIdxs: [0] },
      notes: [{}],
    },
    defaultArrow: {},
  };
  const page = new Page({ host: app, id: 'page-1' });
  app.react.page = page;
  Object.defineProperty(app, 'page', { get: () => app.react.page });

  if (!options.unloaded) {
    page.collab.reset();
    page.elems.setup();
    page.undoRedo.setup();
  }

  /** Adds `count` notes to a region (the page by default); returns them. */
  function addNotes(count: number, region: any = page.root) {
    const result = page.serialization.deserialize(
      {
        root: { noteIdxs: Array.from({ length: count }, (_, i) => i) },
        notes: Array.from({ length: count }, () => ({})),
      },
      region,
    );

    return result.notes as PageNote[];
  }

  /** Two new notes with an arrow from the first to the second. */
  function addConnectedNotes(region: any = page.root) {
    const result = page.serialization.deserialize(
      {
        root: { noteIdxs: [0, 1], arrowIdxs: [0] },
        notes: [{}, {}],
        arrows: [{ source: 0, target: 1 }],
      },
      region,
    );

    return {
      source: result.notes[0] as PageNote,
      target: result.notes[1] as PageNote,
      arrow: result.arrows[0] as PageArrow,
    };
  }

  return { page, app, addNotes, addConnectedNotes };
}
