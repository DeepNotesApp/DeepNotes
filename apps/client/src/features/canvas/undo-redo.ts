import { getYjsValue, Y } from '@syncedstore/core';
import { mainLogger } from 'src/shared/utils/logger';
import { computed, reactive } from 'vue';
import { ySyncPluginKey } from 'y-prosemirror';

import type { Page } from './page';

/** What this needs from the page: its coupling, in one line. */
type PageDeps = Pick<Page, 'arrows' | 'collab' | 'notes' | 'selection'>;

/** The origin of the transactions that restore the selection: not tracked. */
const SELECTION_RESTORE = Symbol('selection-restore');

const _moduleLogger = mainLogger.sub('UndoRedo');

/** The Yjs type behind a synced store value (syncedstore types it loosely). */
function yTypeOf(value: object): Y.AbstractType<unknown> {
  const yValue = getYjsValue(value);

  if (!(yValue instanceof Y.AbstractType)) {
    throw new Error('A synced store value is not a Yjs type.');
  }

  return yValue;
}

/** What this file uses of the history's events. */
interface StackEvent {
  stackItem: { meta: Map<string, string[]> };
}

export class PageUndoRedo {
  readonly page: PageDeps;

  /** Made once the page has synced, so that what it loaded is not undoable */
  undoManager?: Y.UndoManager;

  private readonly react = reactive({
    key: 0,

    canUndo: computed(() => {
      this.react.key;
      return this.undoManager?.canUndo() ?? false;
    }),
    canRedo: computed(() => {
      this.react.key;
      return this.undoManager?.canRedo() ?? false;
    }),
  });

  constructor(input: { page: PageDeps }) {
    this.page = input.page;
  }

  get canUndo() {
    return this.react.canUndo;
  }
  get canRedo() {
    return this.react.canRedo;
  }

  setup() {
    const undoManager = new Y.UndoManager(
      [
        yTypeOf(this.page.collab.store.page),
        yTypeOf(this.page.collab.store.notes),
        yTypeOf(this.page.collab.store.arrows),
      ],
      {
        trackedOrigins: new Set([null, ySyncPluginKey]),
      },
    );

    this.undoManager = undoManager;

    undoManager.on('stack-cleared', (event: unknown) => {
      _moduleLogger.debug('stack-cleared: %o', event);

      this.updateReactiveData();
    });
    undoManager.on('stack-item-added', (event: StackEvent) => {
      _moduleLogger.debug('stack-item-added: %o', event);

      this.updateReactiveData();

      event.stackItem.meta.set(
        'selectedNoteIds',
        this.page.selection.noteIds.slice(),
      );
      event.stackItem.meta.set(
        'selectedArrowIds',
        this.page.selection.arrowIds.slice(),
      );
    });
    undoManager.on('stack-item-updated', (event: StackEvent) => {
      // _moduleLogger.debug('stack-item-updated: %o', event);

      this.updateReactiveData();

      event.stackItem.meta.set(
        'selectedNoteIds',
        this.page.selection.noteIds.slice(),
      );
      event.stackItem.meta.set(
        'selectedArrowIds',
        this.page.selection.arrowIds.slice(),
      );
    });
    undoManager.on('stack-item-popped', (event: StackEvent) => {
      _moduleLogger.debug('stack-item-popped: %o', event);

      this.updateReactiveData();

      // Selecting writes to the document (it brings the elems to the front):
      // under an origin the history does not track, or that write would be a
      // step of its own, and the next redo would redo it instead of the change
      this.page.collab.doc.transact(() => {
        this.page.selection.set(
          ...this.page.notes.fromIds(
            event.stackItem.meta.get('selectedNoteIds') ?? [],
          ),
          ...this.page.arrows.fromIds(
            event.stackItem.meta.get('selectedArrowIds') ?? [],
          ),
        );
      }, SELECTION_RESTORE);
    });
  }

  resetCapturing() {
    this.undoManager?.stopCapturing();
  }

  undo() {
    this.undoManager?.undo();

    this.updateReactiveData();
  }
  redo() {
    this.undoManager?.redo();

    this.updateReactiveData();
  }

  updateReactiveData = () => {
    this.react.key++;
  };

  /** Runs `func` without its changes becoming undoable. */
  skip(func: () => void) {
    const undoManager = this.undoManager;

    // Before the page has synced nothing is tracked yet
    if (undoManager == null) {
      func();
      return;
    }

    const oldTrackedOrigins = undoManager.trackedOrigins;

    undoManager.trackedOrigins = new Set();

    try {
      func();
    } finally {
      undoManager.trackedOrigins = oldTrackedOrigins;
    }
  }
}
