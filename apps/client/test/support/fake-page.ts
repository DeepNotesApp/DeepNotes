/**
 * The smallest page that `Serialization` can work on: a real Yjs-backed page
 * store (the one the app uses) behind the handful of members
 * it reads (`page.notes`, `page.arrows`, `page.collab`, `page.env`). No Vue, no DOM, no network, and no
 * global `internals`.
 */
import { getYjsDoc } from '@syncedstore/core';
import { getSchema } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { nanoid } from 'nanoid';

import { createPageStore } from '../../src/features/canvas/page-doc';
import { Serialization } from '../../src/features/canvas/serialization';
import { INoteCollab } from '../../src/features/canvas/notes/note-collab';
import {
  IArrowCollab,
  IArrowCollabDefault,
} from '../../src/features/canvas/arrows/arrow-collab';
import { INoteCollabDefault } from '../../src/features/canvas/notes/note-collab';
import { makeSlim, wrapSlim } from '../../src/features/canvas/slim';
import { prosemirrorJSONToYXmlFragment } from 'y-prosemirror';

const schema = getSchema([StarterKit]);

export interface FakeRegion {
  id: string;
  react: {
    nextZIndex: number;
    collab: { noteIds: string[]; arrowIds: string[]; nextZIndex: number };
    notes: FakeNote[];
    arrows: FakeArrow[];
  };
}
export type FakeNote = FakeRegion & {
  incomingArrowIds: Set<string>;
  outgoingArrowIds: Set<string>;
};
export interface FakeArrow {
  id: string;
  react: { collab: any };
}

export function createFakePage() {
  const store = createPageStore() as any;
  const doc = getYjsDoc(store);

  const noteWrappers = new Map<string, FakeNote>();
  const arrowWrappers = new Map<string, FakeArrow>();

  /** A note as `Serialization` sees it (`react.notes` follows the page). */
  const noteOf = (id: string): FakeNote => {
    let note = noteWrappers.get(id);

    if (note == null) {
      note = {
        id,
        incomingArrowIds: new Set(),
        outgoingArrowIds: new Set(),
        react: {
          get nextZIndex() {
            return store.notes[id].nextZIndex;
          },
          get collab() {
            return wrapSlim(store.notes[id], INoteCollabDefault());
          },
          get notes() {
            return fromIds(store.notes[id].noteIds, id);
          },
          get arrows() {
            return arrowsFromIds(store.notes[id].arrowIds);
          },
        } as any,
      };

      noteWrappers.set(id, note);
    }

    return note;
  };
  const fromIds = (ids: string[], regionId?: string): FakeNote[] =>
    [...new Set(ids)]
      .filter(
        (id) =>
          store.notes[id] != null &&
          (regionId === undefined || store.notes[id].regionId === regionId),
      )
      .map(noteOf);

  const arrowOf = (id: string): FakeArrow => {
    let arrow = arrowWrappers.get(id);

    if (arrow == null) {
      arrow = {
        id,
        react: {
          get collab() {
            return wrapSlim(store.arrows[id], IArrowCollabDefault());
          },
        },
      };

      arrowWrappers.set(id, arrow);
    }

    return arrow;
  };
  const arrowsFromIds = (ids: string[]): FakeArrow[] =>
    [...new Set(ids)].filter((id) => store.arrows[id] != null).map(arrowOf);

  /** The page itself: the region at the top. */
  const page: FakeRegion & Record<string, any> = {
    id: 'page',
    react: {
      nextZIndex: 0,
      collab: { noteIds: [], arrowIds: [], nextZIndex: 0 },
      get notes() {
        return fromIds(page.react.collab.noteIds, 'page' as any);
      },
      get arrows() {
        return arrowsFromIds(page.react.collab.arrowIds);
      },
    } as any,
    collab: { doc, store },
    notes: { react: { collab: store.notes }, fromIds },
    arrows: { react: { collab: store.arrows }, fromIds: arrowsFromIds },
  };

  // Page logic that needs the session fails loudly here
  page.env = {
    services: {} as any,
    tiptap: () => ({ schema }),
    createRealtimeContext: () => ({}) as any,
    userId: () => 'user-1',
    groupMemberName: () => undefined,
    notifyError: () => undefined,
    pageGroupId: () => undefined,
    routeElemId: () => '',
    isGroupPublic: () => true,
    isMobileAltKeyDown: () => false,
  };

  const serialization = new Serialization({ page: page as any, env: page.env });

  return {
    store,
    page,
    serialization,

    /**
     * Adds a note straight to the store, the way the app stores it (without
     * the values that equal the defaults).
     */
    addNote(
      input: {
        head?: object;
        regionId?: string;
        collab?: Record<string, unknown>;
      } = {},
    ) {
      const id = nanoid();
      const regionId = input.regionId ?? 'page';

      store.notes[id] = makeSlim(
        INoteCollab().parse({
          ...input.collab,
          ...(input.head != null && {
            head: {
              enabled: true,
              value: prosemirrorJSONToYXmlFragment(schema, input.head),
            },
          }),
          regionId,
          zIndex: page.react.collab.nextZIndex++,
        }),
        INoteCollabDefault(),
      );

      if (regionId === 'page') {
        page.react.collab.noteIds.push(id);
      } else {
        store.notes[regionId].noteIds.push(id);
      }

      return id;
    },

    addArrow(source: string, target: string, regionId = 'page') {
      const id = nanoid();

      store.arrows[id] = makeSlim(
        IArrowCollab().parse({ regionId, source, target }),
        IArrowCollabDefault(),
      );

      if (regionId === 'page') {
        page.react.collab.arrowIds.push(id);
      } else {
        store.notes[regionId].arrowIds.push(id);
      }

      noteOf(source).outgoingArrowIds.add(id);
      noteOf(target).incomingArrowIds.add(id);

      return id;
    },

    noteOf,
  };
}
