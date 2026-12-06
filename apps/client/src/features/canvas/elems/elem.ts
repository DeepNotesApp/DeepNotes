import { once } from 'lodash';
import type { ComputedRef, UnwrapNestedRefs } from 'vue';
import { computed, reactive } from 'vue';
import { z } from 'zod';

import type { Page } from '../page';
import type { PageRegion } from '../regions/region';

export type ElemType = 'note' | 'arrow';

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

  index: number;
}

/**
 * What a note and an arrow share. Each subclass says where its data lives
 * (`_readCollab`), so this class knows neither of them.
 */
export abstract class PageElem {
  readonly page: Page;

  readonly id: string;
  abstract readonly type: ElemType;

  readonly react: UnwrapNestedRefs<IElemReact>;

  private readonly _collab?: IElemCollab;

  /** The elem's data from the page's document, `undefined` once it is gone. */
  protected abstract _readCollab(): IElemCollab | undefined;

  constructor(input: {
    page: Page;
    id: string;
    index: number;
    collab?: IElemCollab;
  }) {
    this.page = input.page;

    this.id = input.id;

    this._collab = input.collab;

    this.react = reactive({
      collab: computed(
        () => (this._collab ?? this._readCollab()) as IElemCollab,
      ),

      region: computed(
        () => this.page.regions.fromId(this.react.collab?.regionId!)!,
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

      index: input.index,

      active: computed(() => this.page.activeElem.is(this.id)),
      selected: computed(() => this.page.selection.has(this)),
      editing: computed(() => this.page.editing.react.elemId === this.id),
    });
  }
}
