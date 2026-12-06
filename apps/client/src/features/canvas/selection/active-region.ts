import type { ComputedRef, UnwrapNestedRefs } from 'vue';
import { computed, reactive } from 'vue';

import type { Page } from '../page';
import type { PageRegion } from '../regions/region';

/** What this needs from the page: its coupling, in one line. */
type PageDeps = Pick<Page, 'id' | 'regions'>;

export interface IActiveRegionReact {
  id: string;

  value: ComputedRef<PageRegion>;
}

export class PageActiveRegion {
  readonly page: PageDeps;

  readonly react: UnwrapNestedRefs<IActiveRegionReact>;

  constructor(input: { page: PageDeps }) {
    this.page = input.page;

    this.react = reactive({
      id: this.page.id,

      value: computed(() => this.page.regions.fromId(this.react.id)),
    });
  }

  get value() {
    return this.react.value;
  }
}
