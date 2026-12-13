import { once } from 'lodash';
import type { PageEnv } from 'src/features/canvas/page-env';
import { afterRender } from 'src/shared/utils/after-render';
import { mainLogger } from 'src/shared/utils/logger';
import { z } from 'src/shared/utils/zod';
import type { ComputedRef, UnwrapNestedRefs } from 'vue';
import { computed, reactive } from 'vue';

import type { NoteResizeState } from '../notes/resize-state';
import type { Page } from '../page';
import type { PageRegion } from '../regions/region';

export type ElemType = 'note' | 'arrow';

/** What a note or an arrow asks of the app around the page. */
export type ElemEnv = Pick<PageEnv, 'dom'>;

export const IElemCollab = once(() =>
  z.object({
    regionId: z.string().nullable().default(null),
  }),
);
export type IElemCollab = z.infer<ReturnType<typeof IElemCollab>>;

export interface IElemReact {
  collab: ComputedRef<IElemCollab>;

  region: ComputedRef<PageRegion>;

  visible: ComputedRef<boolean>;

  /** Derived from the page: the selection, the active element and editing own these. */
  active: ComputedRef<boolean>;
  selected: ComputedRef<boolean>;
  editing: ComputedRef<boolean>;

  index: ComputedRef<number>;

  /** The views have had time to draw it where it is now. */
  loaded: boolean;
  /**
   * Not to be shown yet: not loaded. Never the one being edited, since the
   * browser cannot focus what is hidden, and a new note needs the focus at once.
   */
  hidden: ComputedRef<boolean>;
}

/** What a note or an arrow needs from the page: its coupling, in one line. */
/**
 * What a note and an arrow ask the editor about themselves. They declare the
 * questions and know nothing of who answers (selection, dragging, resizing...):
 * those sit above them, and `Page` answers.
 */
export interface ElemState {
  isActive(id: string): boolean;
  isSelected(elem: PageElem): boolean;
  isEditing(id: string): boolean;
  isDragging(id: string): boolean;
  /** The resize in progress of a note, if any. */
  resizeOf(id: string): NoteResizeState | undefined;
}

/** What a note and an arrow need from the page. */
export type ElemPage = Pick<
  Page,
  | 'arrows'
  | 'collab'
  | 'elemState'
  | 'id'
  | 'notes'
  | 'readOnly'
  | 'rects'
  | 'regions'
>;

/**
 * What a note and an arrow share. Each subclass says where its data lives
 * (`_readCollab`), so this class knows neither of them.
 */
export abstract class PageElem {
  readonly page: ElemPage;

  /** What it needs from the app around the page. */
  readonly env: ElemEnv;

  readonly id: string;
  abstract readonly type: ElemType;

  readonly react: UnwrapNestedRefs<IElemReact>;

  private readonly _collab?: IElemCollab;

  /** The elem's data from the page's document, `undefined` once it is gone. */
  protected abstract _readCollab(): IElemCollab | undefined;

  constructor(input: {
    page: ElemPage;
    env: ElemEnv;
    id: string;
    collab?: IElemCollab;
  }) {
    this.page = input.page;
    this.env = input.env;

    this.id = input.id;

    this._collab = input.collab;

    this.react = reactive({
      collab: computed(
        () => (this._collab ?? this._readCollab()) as IElemCollab,
      ),

      region: computed(() =>
        this.page.regions.fromIdOrRoot(this.react.collab?.regionId),
      ),

      visible: computed(() => {
        if (this.react.region.type === 'page') {
          return true;
        }

        if (!this.react.region.react.container.visible) {
          return false;
        }

        return this.react.region.react.visible;
      }),

      // Where it is in its region's list: read from the region, never kept
      index: computed(
        () =>
          this.react.region?.react[
            this.type === 'note' ? 'noteIndexes' : 'arrowIndexes'
          ][this.id] ?? 0,
      ),

      active: computed(() => this.page.elemState.isActive(this.id)),
      selected: computed(() => this.page.elemState.isSelected(this)),
      editing: computed(() => this.page.elemState.isEditing(this.id)),

      loaded: false,
      hidden: computed(() => !this.react.loaded && !this.react.editing),
    });

    this._awaitRender();
  }

  private _placement = 0;

  /**
   * Called when the elem is put on the page or in another region: it counts as
   * loaded once the views have drawn it. Only the latest placement counts, so
   * a timer from an earlier one cannot show it too soon.
   */
  protected _awaitRender() {
    const placement = ++this._placement;

    this.react.loaded = false;

    afterRender(() => {
      if (placement === this._placement) {
        this.react.loaded = true;

        mainLogger.info(`${this.type} loaded (${this.id})`);
      }
    });
  }
}
