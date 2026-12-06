import type { ComputedRef, UnwrapNestedRefs } from 'vue';
import { computed, reactive } from 'vue';

import type { PageArrow } from '../arrows/arrow';
import type { PageElem } from '../elems/elem';
import type { ElemType } from '../elems/elem';
import type { PageNote } from '../notes/note';
import type { Page } from '../page';

/** What this needs from the page: its coupling, in one line. */
type PageDeps = Pick<Page, 'arrows' | 'notes'>;

export interface IActiveElemReact {
  id?: string;
  type?: ElemType;

  value: ComputedRef<PageNote | PageArrow | null>;

  exists: ComputedRef<boolean>;
}

export class PageActiveElem {
  readonly page: PageDeps;

  private readonly react: UnwrapNestedRefs<IActiveElemReact>;

  constructor(input: { page: PageDeps }) {
    this.page = input.page;

    this.react = reactive({
      value: computed((): PageNote | PageArrow | null => {
        if (this.react.id == null || this.react.type == null) {
          return null;
        }

        const elems =
          this.react.type === 'note' ? this.page.notes : this.page.arrows;
        const activeElem = elems.react.map[this.react.id] ?? null;

        if (activeElem == null) {
          return null;
        }

        return activeElem;
      }),

      exists: computed(() => this.react.value != null),
    });
  }

  get exists() {
    return this.react.exists;
  }

  get value() {
    return this.react.value;
  }

  is(elemId: string) {
    return elemId === this.react.id;
  }

  /**
   * Makes it the active one. Only a selected element can be: use
   * `selection.activate` to select it too.
   */
  set(elem: PageElem | null) {
    if (elem?.type === 'note') {
      (elem as PageNote).bringToTop();
    }

    this.react.id = elem?.id;
    this.react.type = elem?.type;
  }

  clear() {
    this.set(null);
  }
}
