import { isNanoID } from '@stdlib/misc';
import { watchUntilTrue } from '@stdlib/vue';
import type { RealtimeContext } from 'src/core/realtime/context';
import { scrollIntoView } from 'src/features/canvas/camera/scroll-into-view';
import type { PageEnv } from 'src/features/canvas/page-env';
import { nextRender } from 'src/shared/utils/after-render';
import { mainLogger } from 'src/shared/utils/logger';
import { reportError } from 'src/shared/utils/report-error';
import type { ComputedRef, UnwrapNestedRefs } from 'vue';
import { computed, nextTick, reactive, toRaw } from 'vue';

import { PageArrow } from './arrows/arrow';
import { PageArrowCreation } from './arrows/arrow-creation';
import { ArrowGrabbing } from './arrows/arrow-grabbing';
import { PageArrows } from './arrows/arrows';
import { PageCamera } from './camera/camera';
import { PageDisplay } from './camera/display';
import { PagePanning } from './camera/panning';
import { PagePinching } from './camera/pinching';
import { PageZooming } from './camera/zooming';
import { PageCollab } from './collab/collab';
import type { SaveState } from './collab/websocket';
import { PageClipboard } from './elems/clipboard';
import { PageDeleting } from './elems/deleting';
import { PageEditing } from './elems/editing';
import type { ElemState } from './elems/elem';
import { PageElems } from './elems/elems';
import { PageFindAndReplace } from './elems/find-and-replace';
import { NoteAligning } from './notes/aligning';
import { NoteCloning } from './notes/cloning';
import { NoteCreation } from './notes/creation';
import { NoteDragging } from './notes/dragging';
import { PageNote } from './notes/note';
import { PageNotes } from './notes/notes';
import { NoteResizing } from './notes/resizing';
import type { PageHost } from './page-host';
import { isPageReadOnly } from './page-permissions';
import { PageRoot } from './regions/page-root';
import { PageRegions } from './regions/regions';
import { PageActiveElem } from './selection/active-elem';
import { PageActiveRegion } from './selection/active-region';
import { PageBoxSelection } from './selection/box-selection';
import { PageClickSelection } from './selection/click-selection';
import { PageSelection } from './selection/selection';
import { Serialization } from './serialization';
import { PagePos } from './space/pos';
import { PageRects } from './space/rects';
import { PageSizes } from './space/sizes';
import { PageUndoRedo } from './undo-redo';

export type PageStatus =
  | undefined
  | 'error'
  | 'page-nonexistent'
  | 'pro-plan-required'
  | 'non-free-page'
  | 'page-deleted'
  | 'group-deleted'
  | 'invited'
  | 'rejected'
  | 'unauthorized'
  | 'password'
  | 'success';

export interface IAppPageReact {
  active: ComputedRef<boolean>;

  status?: PageStatus;
  errorMessage?: string;

  groupId: ComputedRef<string | null>;
  readOnly: ComputedRef<boolean>;

  loading: boolean;
}

export class Page {
  readonly host: PageHost;
  private readonly env: PageEnv;
  readonly id: string;

  readonly realtimeCtx: InstanceType<ReturnType<typeof RealtimeContext>>;

  private readonly react: UnwrapNestedRefs<IAppPageReact>;

  /** The connection is off because the page is not to be shown. */
  private closed = true;
  private loadingContent?: Promise<void>;
  /** The document is synced and the canvas set up. */
  private contentReady = false;
  /** Everything is in place, the camera too. */
  private loaded = false;
  private loadFailed = false;

  /** The region at the top: the page's own notes and arrows. */
  readonly root: PageRoot;

  /** The editor's answers about an elem, for notes and arrows (`ElemState`). */
  readonly elemState: ElemState;

  readonly serialization: Serialization;

  readonly collab: PageCollab;
  readonly undoRedo: PageUndoRedo;

  readonly pos: PagePos;
  readonly rects: PageRects;
  readonly sizes: PageSizes;

  readonly camera: PageCamera;
  readonly display: PageDisplay;
  readonly panning: PagePanning;
  readonly zooming: PageZooming;
  readonly pinching: PagePinching;

  readonly selection: PageSelection;
  readonly activeElem: PageActiveElem;
  readonly activeRegion: PageActiveRegion;
  readonly clickSelection: PageClickSelection;
  readonly boxSelection: PageBoxSelection;

  readonly regions: PageRegions;

  readonly elems: PageElems;
  readonly deleting: PageDeleting;
  readonly clipboard: PageClipboard;
  readonly editing: PageEditing;
  readonly findAndReplace: PageFindAndReplace;

  readonly notes: PageNotes;
  readonly creation: NoteCreation;
  readonly dragging: NoteDragging;
  readonly cloning: NoteCloning;
  readonly resizing: NoteResizing;
  readonly aligning: NoteAligning;

  readonly arrows: PageArrows;
  readonly arrowCreation: PageArrowCreation;
  readonly arrowGrabbing: ArrowGrabbing;

  constructor(input: { host: PageHost; id: string }) {
    this.host = input.host;
    this.env = input.host.env;
    this.id = input.id;

    this.realtimeCtx = this.env.createRealtimeContext();

    this.elemState = {
      isActive: (id) => this.activeElem.is(id),
      isSelected: (elem) => this.selection.has(elem),
      isEditing: (id) => this.editing.elemId === id,
      isDragging: (id) => !!this.dragging.noteIds[id],
      resizeOf: (id) => this.resizing.states[id],
    };

    this.react = reactive({
      // Page

      active: computed(() => this.host.page === this),

      groupId: computed(() => this.env.pageGroupId(this.id) ?? null),

      readOnly: computed(() => {
        const ctx = this.realtimeCtx;
        const userId = this.env.services.userId;
        const groupId = this.react.groupId;

        return isPageReadOnly({
          userId,
          pageDeleted: !!ctx.hget('page', this.id, 'permanent-deletion-date'),
          groupDeleted:
            groupId != null &&
            !!ctx.hget('group', groupId, 'permanent-deletion-date'),
          userPlan:
            userId == null ? undefined : ctx.hget('user', userId, 'plan'),
          pageIsFree: ctx.hget('page', this.id, 'free'),
          role:
            userId == null || groupId == null
              ? undefined
              : ctx.hget('group-member', `${groupId}:${userId}`, 'role'),
        });
      }),

      loading: true,
    });

    // Built from the bottom up (see `layers` in `test/page-architecture.spec.ts`)

    // The document

    this.collab = new PageCollab({ page: this, env: this.env });

    // Space

    this.camera = new PageCamera();
    this.sizes = new PageSizes({ page: this });
    this.pos = new PagePos({ page: this, env: this.env });
    this.rects = new PageRects({ page: this, env: this.env });
    this.display = new PageDisplay({ page: this, env: this.env });

    // Entities

    this.root = new PageRoot({ page: this, env: this.env });
    this.regions = new PageRegions({ page: this, root: this.root });
    this.elems = new PageElems({ page: this });

    this.notes = new PageNotes({
      page: this,
      createNote: (args) =>
        new PageNote({ page: this, env: this.env, ...args }),
      onReinserted: (note) => this.selection.remove(note),
    });
    this.arrows = new PageArrows({
      page: this,
      createArrow: (args) =>
        new PageArrow({ page: this, env: this.env, ...args }),
    });

    // Editor state

    this.selection = new PageSelection({ page: this });
    this.activeElem = new PageActiveElem({ page: this });
    this.activeRegion = new PageActiveRegion({ page: this });
    this.editing = new PageEditing({ page: this, env: this.env });
    this.undoRedo = new PageUndoRedo({ page: this });

    // Controllers

    this.serialization = new Serialization({ page: this, env: this.env });

    this.panning = new PagePanning({ page: this });
    this.zooming = new PageZooming({ page: this });
    this.pinching = new PagePinching({ page: this });

    this.clickSelection = new PageClickSelection({ page: this });
    this.boxSelection = new PageBoxSelection({ page: this });

    this.deleting = new PageDeleting({ page: this });
    this.clipboard = new PageClipboard({ page: this, env: this.env });
    this.findAndReplace = new PageFindAndReplace({ page: this });

    this.creation = new NoteCreation({ page: this, defaults: this.host });
    this.dragging = new NoteDragging({ page: this });
    this.cloning = new NoteCloning({ page: this });
    this.resizing = new NoteResizing({ page: this });
    this.aligning = new NoteAligning({ page: this });

    this.arrowGrabbing = new ArrowGrabbing({ page: this, env: this.env });
    this.arrowCreation = new PageArrowCreation({
      page: this,
      env: this.env,
      defaults: this.host,
      createArrow: (args) =>
        new PageArrow({ page: this, env: this.env, ...args }),
    });
  }

  get loading() {
    return this.react.loading;
  }
  get hasUnsavedChanges() {
    return this.collab.websocket.saveState.unsaved;
  }
  /** Of the document, and of the titles and names written beside it. */
  get saveState(): SaveState {
    const document = this.collab.websocket.saveState;
    const values = this.env.services.realtime.saveState;

    return {
      connected: document.connected && values.connected,
      unsaved: document.unsaved || values.unsaved,
      tooLarge: document.tooLarge,
    };
  }
  get status() {
    return this.react.status;
  }
  /** The page's group: unknown while the page loads, or if it does not exist. */
  get groupId(): string | null {
    return this.react.groupId;
  }
  get errorMessage() {
    return this.react.errorMessage;
  }

  /** The status, read without making the caller depend on it. */
  peekStatus() {
    return toRaw(this.react).status;
  }

  setStatus(status: PageStatus, loading = false) {
    this.react.status = status;
    this.react.loading = loading;
  }

  /**
   * Connects the page and, the first time, loads it. Safe to call whenever
   * the page may be shown again: what is loaded is kept, undo history too.
   */
  async open() {
    this.closed = false;

    this.collab.websocket.connect();

    if (this.react.active) {
      this.collab.websocket.enableLocalAwareness();
    }

    if (this.loaded) {
      this.setStatus('success');

      return;
    }

    this.setStatus(this.contentReady ? 'success' : undefined, true);

    await (this.loadingContent ??= this.load());

    if (this.loadFailed && !this.closed) {
      this.fail('This page could not be loaded.');
    }
  }

  /** Disconnects the page and says why it is not shown. */
  close(status: PageStatus) {
    this.closed = true;

    this.collab.websocket.disconnect();

    this.setStatus(status);
  }

  /** Disconnects the page and shows an error in its place. */
  fail(message: string) {
    this.react.errorMessage = message;

    this.close('error');
  }

  /** Runs once: what it sets up cannot be set up twice. */
  private async load() {
    try {
      // Setup collaboration

      await this.collab.setup();

      // Post-sync setup

      this.elems.setup();

      this.undoRedo.setup();

      this.contentReady = true;

      if (!this.closed) {
        this.react.status = 'success';
      }

      // The views mount the notes, which start their own wait to be loaded
      await nextTick();

      await watchUntilTrue(() => {
        for (const note of this.root.react.notes) {
          if (!note.react.loaded) {
            return false;
          }
        }

        return true;
      });

      // Every note has its final size
      await nextRender();

      mainLogger.sub('page.load').info('All notes loaded');

      const elemId = this.env.routeElemId();

      if (isNanoID(elemId)) {
        const elem = this.notes.fromId(elemId) ?? this.arrows.fromId(elemId);

        if (elem != null) {
          this.selection.set(elem);

          const elemElem =
            elem.type === 'note'
              ? elem.getElem('note-frame')
              : elem.getHitboxElem();

          if (elemElem != null) {
            scrollIntoView(this, elemElem, {
              animate: false,
              centerCamera: true,
            });
          }
        }
      }

      this.zooming.fitToScreen();

      // The camera is in place: only now take the loading screen away
      await nextRender();
    } catch (error) {
      mainLogger.error(error);
      reportError('page-load', error);

      // Once the content is in place, what fails after it (the camera) is no
      // reason to hide the page
      this.loadFailed = !this.contentReady;
    }

    this.loaded = this.contentReady;
    this.react.loading = false;
  }

  get readOnly(): boolean {
    return this.react.readOnly;
  }

  activate(parentPageId?: string) {
    void this.host.bump(this.id, parentPageId);

    this.collab.websocket.enableLocalAwareness();
  }
  deactivate() {
    this.collab.websocket.disableLocalAwareness();
  }

  destroy() {
    this.pinching.destroy();

    this.collab.destroy();

    this.realtimeCtx.destroy();
  }
}
