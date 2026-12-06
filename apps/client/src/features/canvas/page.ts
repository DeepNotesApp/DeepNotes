import { isNanoID, sleep, Vec2 } from '@stdlib/misc';
import { watchUntilTrue } from '@stdlib/vue';
import { mainLogger } from 'src/boot/logger.client';
import type { RealtimeContext } from 'src/core/realtime/context';
import type { Pages } from 'src/features/pages/pages';
import { scrollIntoView } from 'src/shared/utils/scroll-into-view';
import type { ComputedRef, UnwrapNestedRefs } from 'vue';
import { computed, reactive } from 'vue';

import { PageArrow } from './arrows/arrow';
import { PageArrowCreation } from './arrows/arrow-creation';
import { PageArrows } from './arrows/arrows';
import { PageCamera } from './camera/camera';
import { PagePanning } from './camera/panning';
import { PagePinching } from './camera/pinching';
import { PageZooming } from './camera/zooming';
import { PageCollab } from './collab/collab';
import { PageClipboard } from './elems/clipboard';
import { PageDeleting } from './elems/deleting';
import { PageEditing } from './elems/editing';
import type { PageElem } from './elems/elem';
import { PageElems } from './elems/elems';
import { PageFindAndReplace } from './elems/find-and-replace';
import { NoteAligning } from './notes/aligning';
import { NoteCloning } from './notes/cloning';
import { NoteCreation } from './notes/creation';
import { NoteDragging } from './notes/dragging';
import { NoteDropping } from './notes/dropping';
import { PageNote } from './notes/note';
import { PageNotes } from './notes/notes';
import { NoteResizing } from './notes/resizing';
import { isPageReadOnly } from './page-permissions';
import type { IPageRegion, IRegionReact } from './regions/region';
import type { IPageCollabOutput } from './regions/region';
import { getIslandRegions } from './regions/region';
import { getIslandRoot } from './regions/region';
import { PageRegions } from './regions/regions';
import { PageActiveElem } from './selection/active-elem';
import { PageActiveRegion } from './selection/active-region';
import { PageBoxSelection } from './selection/box-selection';
import { PageClickSelection } from './selection/click-selection';
import { PageSelection } from './selection/selection';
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

export interface IAppPageReact extends IRegionReact {
  collab: ComputedRef<IPageCollabOutput>;

  active: ComputedRef<boolean>;

  status?: PageStatus;
  errorMessage?: string;

  groupId: ComputedRef<string>;
  readOnly: ComputedRef<boolean>;

  loading: boolean;
}

export class Page implements IPageRegion {
  readonly type = 'page';

  readonly app: Pages;
  readonly id: string;

  readonly realtimeCtx: InstanceType<ReturnType<typeof RealtimeContext>>;

  readonly react: UnwrapNestedRefs<IAppPageReact>;

  readonly collab: PageCollab;
  readonly undoRedo: PageUndoRedo;

  readonly pos: PagePos;
  readonly rects: PageRects;
  readonly sizes: PageSizes;

  readonly camera: PageCamera;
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
  readonly dropping: NoteDropping;
  readonly cloning: NoteCloning;
  readonly resizing: NoteResizing;
  readonly aligning: NoteAligning;

  readonly arrows: PageArrows;
  readonly arrowCreation: PageArrowCreation;

  getContainerClientRect() {
    const pageElem = document.querySelector(
      `.display-page[data-page-id="${this.id}"]`,
    );

    if (pageElem == null) {
      return;
    }

    return this.rects.fromDOM(pageElem.getBoundingClientRect());
  }
  getContainerWorldRect() {
    const containerClientRect = this.getContainerClientRect();

    if (containerClientRect == null) {
      return;
    }

    return this.rects.clientToWorld(containerClientRect);
  }

  getOriginClientPos() {
    const originElem = document.querySelector(
      `.display-page[data-page-id="${this.id}"] .dom-viewbox`,
    );

    if (originElem == null) {
      return;
    }

    return this.rects.fromDOM(originElem.getBoundingClientRect()).topLeft;
  }
  getOriginWorldPos() {
    return new Vec2();
  }

  constructor(input: { app: Pages; id: string }) {
    this.app = input.app;
    this.id = input.id;

    this.realtimeCtx = input.app.env.createRealtimeContext();

    this.react = reactive({
      // Region

      collab: computed(() => this.collab.store.page),

      _nextZIndex: 0,
      nextZIndex: computed({
        get: () =>
          Math.max(this.react.collab.nextZIndex, this.react._nextZIndex),
        set: (value) => {
          value ||= 0;

          this.react.collab.nextZIndex = value;
          this.react._nextZIndex = value;
        },
      }),

      notes: computed(() => this.notes.fromIds(this.react.collab.noteIds)),
      arrows: computed(() => this.arrows.fromIds(this.react.collab.arrowIds)),

      elems: computed(() =>
        (this.react.notes as PageElem[]).concat(this.react.arrows),
      ),

      islandRoot: computed(() => getIslandRoot(this)),
      islandRegions: computed(() => getIslandRegions(this)),

      // Page

      active: computed(() => this.app.page === this),

      groupId: computed(() => this.app.env.pageGroupId(this.id)!),

      readOnly: computed(() => {
        const ctx = this.realtimeCtx;
        const userId = this.app.env.services.userId;

        return isPageReadOnly({
          userId,
          pageDeleted: !!ctx.hget('page', this.id, 'permanent-deletion-date'),
          groupDeleted: !!ctx.hget(
            'group',
            this.react.groupId,
            'permanent-deletion-date',
          ),
          userPlan:
            userId == null ? undefined : ctx.hget('user', userId, 'plan'),
          pageIsFree: ctx.hget('page', this.id, 'free'),
          role:
            userId == null
              ? undefined
              : ctx.hget(
                  'group-member',
                  `${this.react.groupId}:${userId}`,
                  'role',
                ),
        });
      }),

      loading: true,
    });

    this.collab = new PageCollab({ page: this });
    this.undoRedo = new PageUndoRedo({ page: this });

    this.pos = new PagePos({ page: this });
    this.rects = new PageRects({ page: this });
    this.sizes = new PageSizes({ page: this });

    this.camera = new PageCamera({ page: this });
    this.panning = new PagePanning({ page: this });
    this.zooming = new PageZooming({ page: this });
    this.pinching = new PagePinching({ page: this });

    this.selection = new PageSelection({ page: this });
    this.activeElem = new PageActiveElem({ page: this });
    this.activeRegion = new PageActiveRegion({ page: this });
    this.clickSelection = new PageClickSelection({ page: this });
    this.boxSelection = new PageBoxSelection({ page: this });

    this.regions = new PageRegions({ page: this, root: this });

    this.elems = new PageElems({ page: this });
    this.deleting = new PageDeleting({ page: this });
    this.clipboard = new PageClipboard({ page: this });
    this.editing = new PageEditing({ page: this });
    this.findAndReplace = new PageFindAndReplace({ page: this });

    this.notes = new PageNotes({
      page: this,
      createNote: (args) => new PageNote({ page: this, ...args }),
      onReinserted: (note) => this.selection.remove(note),
    });
    this.creation = new NoteCreation({ page: this });
    this.dragging = new NoteDragging({ page: this });
    this.dropping = new NoteDropping({ page: this });
    this.cloning = new NoteCloning({ page: this });
    this.resizing = new NoteResizing({ page: this });
    this.aligning = new NoteAligning({ page: this });

    this.arrows = new PageArrows({
      page: this,
      createArrow: (args) => new PageArrow({ page: this, ...args }),
    });
    this.arrowCreation = new PageArrowCreation({
      page: this,
      createArrow: (args) => new PageArrow({ page: this, ...args }),
    });
  }

  setStatus(status: PageStatus, loading = false) {
    this.react.status = status;
    this.react.loading = loading;
  }

  async finishSetup() {
    try {
      this.react.loading = true;

      // Setup collaboration

      await this.collab.setup();

      // Post-sync setup

      this.elems.setup();

      this.undoRedo.setup();

      this.react.status = 'success';

      await sleep();
      await watchUntilTrue(() => {
        for (const note of this.react.notes) {
          if (!note.react.loaded) {
            return false;
          }
        }

        return true;
      });
      await sleep();

      mainLogger.sub('page.finishSetup').info('All notes loaded');

      const elemId = this.app.env.routeElemId();

      if (isNanoID(elemId)) {
        const elem = this.notes.fromId(elemId) ?? this.arrows.fromId(elemId);

        if (elem != null) {
          this.selection.set(elem);

          const elemElem =
            elem.type === 'note'
              ? elem.getElem('note-frame')
              : elem.getHitboxElem();

          if (elemElem != null) {
            scrollIntoView(this.app, elemElem, {
              animate: false,
              centerCamera: true,
            });
          }
        }
      }

      this.zooming.fitToScreen();

      await sleep();
    } catch (error) {
      mainLogger.error(error);
    }

    this.react.loading = false;
  }

  get readOnly(): boolean {
    return this.react.readOnly;
  }

  activate(parentPageId?: string) {
    void this.app.bump(this.id, parentPageId);

    this.collab.websocket.enableLocalAwareness();
  }
  deactivate() {
    this.collab.websocket.disableLocalAwareness();
  }

  fixDisplay() {
    const pageElem = document.querySelector(
      `.display-screens[data-page-id="${this.id}"]`,
    ) as HTMLElement;
    const worldElem = document.querySelector(
      `.display-world[data-page-id="${this.id}"]`,
    ) as HTMLElement;

    if (worldElem == null) {
      return;
    }

    const pageRect = pageElem.getBoundingClientRect();
    const worldRect = worldElem.getBoundingClientRect();

    if (worldRect.x !== pageRect.x || worldRect.y !== pageRect.y) {
      this.camera.pos = this.camera.pos.add(
        this.sizes.screenToWorld2D(
          new Vec2(pageRect.x, pageRect.y).sub(
            new Vec2(worldRect.x, worldRect.y),
          ),
        ),
      );

      pageElem.style.position = 'static';

      setTimeout(() => {
        pageElem.style.position = 'absolute';
      });
    }
  }

  destroy() {
    this.pinching.destroy();

    this.collab.destroy();

    this.realtimeCtx.destroy();
  }
}
