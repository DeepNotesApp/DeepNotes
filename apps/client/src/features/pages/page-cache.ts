import type { ShallowReactive, UnwrapNestedRefs } from 'vue';
import { reactive, shallowReactive } from 'vue';

import type { Page } from '../canvas/page';
import type { Pages } from './pages';

export const MAX_CACHED_PAGES = 3;

export interface IPageCacheReact {
  cache: ShallowReactive<Page[]>;
}

export class PageCache {
  readonly app: Pages;

  readonly react: UnwrapNestedRefs<IPageCacheReact>;

  constructor(input: { app: Pages }) {
    this.app = input.app;

    this.react = reactive({
      cache: shallowReactive([]),
    });
  }

  get(pageId: string): Page | null {
    return this.react.cache.find((page) => page.id === pageId) ?? null;
  }
  has(pageId: string): boolean {
    return this.get(pageId) != null;
  }

  add(page: Page): void {
    this.react.cache.push(page);

    if (this.react.cache.length > MAX_CACHED_PAGES) {
      // The oldest one with nothing to lose: dropping a page drops the changes
      // it has not saved yet. The one just added stays in any case
      const index = this.react.cache
        .slice(0, -1)
        .findIndex((cached) => !cached.hasUnsavedChanges);

      if (index >= 0) {
        this.react.cache.splice(index, 1)[0].destroy();
      }
    }
  }

  bump(pageId: string): void {
    const pageIdx = this.react.cache.findIndex((page) => page.id === pageId);

    if (pageIdx < 0) {
      return;
    }

    const [page] = this.react.cache.splice(pageIdx, 1);

    this.react.cache.push(page);
  }
}
