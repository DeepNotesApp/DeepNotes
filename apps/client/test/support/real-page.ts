/**
 * A real `Page` with every subsystem of the canvas (selection, notes, arrows,
 * clipboard, undo...) over a real Yjs document, and a fake app around it. No
 * DOM, no network. Use it to test behaviour that spans subsystems.
 */
import { enableVueBindings } from '@syncedstore/core';
import { getSchema } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import * as Vue from 'vue';

import { PageArrow } from '../../src/features/canvas/arrows/arrow';
import { PageArrowCreation } from '../../src/features/canvas/arrows/arrow-creation';
import { PageArrows } from '../../src/features/canvas/arrows/arrows';
import { PageCamera } from '../../src/features/canvas/camera/camera';
import { PagePanning } from '../../src/features/canvas/camera/panning';
import { PagePinching } from '../../src/features/canvas/camera/pinching';
import { PageZooming } from '../../src/features/canvas/camera/zooming';
import { PageCollab } from '../../src/features/canvas/collab/collab';
import { PagePresence } from '../../src/features/canvas/collab/presence';
import { PageClipboard } from '../../src/features/canvas/elems/clipboard';
import { PageDeleting } from '../../src/features/canvas/elems/deleting';
import { PageEditing } from '../../src/features/canvas/elems/editing';
import { PageElems } from '../../src/features/canvas/elems/elems';
import { PageFindAndReplace } from '../../src/features/canvas/elems/find-and-replace';
import { NoteAligning } from '../../src/features/canvas/notes/aligning';
import { NoteCloning } from '../../src/features/canvas/notes/cloning';
import { NoteDragging } from '../../src/features/canvas/notes/dragging';
import { NoteDropping } from '../../src/features/canvas/notes/dropping';
import { PageNote } from '../../src/features/canvas/notes/note';
import { PageNotes } from '../../src/features/canvas/notes/notes';
import { NoteResizing } from '../../src/features/canvas/notes/resizing';
import { Page } from '../../src/features/canvas/page';
import { PageRegions } from '../../src/features/canvas/regions/regions';
import { PageActiveElem } from '../../src/features/canvas/selection/active-elem';
import { PageActiveRegion } from '../../src/features/canvas/selection/active-region';
import { PageBoxSelection } from '../../src/features/canvas/selection/box-selection';
import { PageClickSelection } from '../../src/features/canvas/selection/click-selection';
import { PageSelection } from '../../src/features/canvas/selection/selection';
import { Serialization } from '../../src/features/canvas/serialization';
import { PagePos } from '../../src/features/canvas/space/pos';
import { PageRects } from '../../src/features/canvas/space/rects';
import { PageSizes } from '../../src/features/canvas/space/sizes';
import { PageUndoRedo } from '../../src/features/canvas/undo-redo';

// What the app's `syncedstore` boot file does: the document drives Vue
enableVueBindings(Vue);

const schema = getSchema([StarterKit]);

const noop = () => undefined;

/** The canvas classes, built the way `core/factories` builds them. */
function canvasFactories() {
  const factories: any = {};
  const make =
    (Class: any) =>
    (args: any): any =>
      new Class({ factories, ...args });

  Object.assign(factories, {
    Serialization: make(Serialization),
    Page: make(Page),
    PageCollab: make(PageCollab),
    PagePresence: make(PagePresence),
    PageWebsocket: () => ({
      destroy: noop,
      enableLocalAwareness: noop,
      disableLocalAwareness: noop,
    }),
    PageUndoRedo: make(PageUndoRedo),
    PagePos: make(PagePos),
    PageRects: make(PageRects),
    PageSizes: make(PageSizes),
    PageCamera: make(PageCamera),
    PagePanning: make(PagePanning),
    PageZooming: make(PageZooming),
    PagePinching: make(PagePinching),
    PageSelection: make(PageSelection),
    PageActiveElem: make(PageActiveElem),
    PageActiveRegion: make(PageActiveRegion),
    PageClickSelection: make(PageClickSelection),
    PageBoxSelection: make(PageBoxSelection),
    PageRegions: make(PageRegions),
    PageElems: make(PageElems),
    PageDeleting: make(PageDeleting),
    PageClipboard: make(PageClipboard),
    PageEditing: make(PageEditing),
    PageFindAndReplace: make(PageFindAndReplace),
    PageNotes: make(PageNotes),
    PageNoteDragging: make(NoteDragging),
    PageNoteDropping: make(NoteDropping),
    PageNoteCloning: make(NoteCloning),
    PageNoteResizing: make(NoteResizing),
    PageNoteAligning: make(NoteAligning),
    PageNote: make(PageNote),
    PageArrows: make(PageArrows),
    PageArrowCreation: make(PageArrowCreation),
    PageArrow: make(PageArrow),
  });

  return factories;
}

export function createRealPage(options: { role?: string } = {}) {
  const role = options.role ?? 'owner';

  const factories = canvasFactories();

  const app: any = {
    factories,
    react: { page: undefined as any, recentPageIds: [] },
    env: {
      services: { userId: 'user-1' },
      tiptap: () => ({ schema }),
      createRealtimeContext: () => ({
        hget: (prefix: string, _id: string, field: string) =>
          prefix === 'group-member' && field === 'role'
            ? role
            : prefix === 'user' && field === 'plan'
              ? 'pro'
              : undefined,
        destroy: noop,
      }),
      pageGroupId: () => 'group-1',
      routeElemId: () => '',
      isGroupPublic: () => true,
      isMobileAltKeyDown: () => false,
    },
    pageCache: { bump: noop },
    defaultNote: undefined,
  };
  app.serialization = factories.Serialization({ app });

  const page: Page = factories.Page({ app, id: 'page-1' });
  app.react.page = page;
  Object.defineProperty(app, 'page', { get: () => app.react.page });

  page.collab.reset();
  page.elems.setup();
  page.undoRedo.setup();

  /** Adds `count` notes to a region (the page by default); returns them. */
  function addNotes(count: number, region: any = page) {
    const result = app.serialization.deserialize(
      {
        root: { noteIdxs: Array.from({ length: count }, (_, i) => i) },
        notes: Array.from({ length: count }, () => ({})),
      },
      region,
    );

    return result.notes as PageNote[];
  }

  /** Two new notes with an arrow from the first to the second. */
  function addConnectedNotes(region: any = page) {
    const result = app.serialization.deserialize(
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
