import type { Y } from '@syncedstore/core';
import { getYjsValue } from '@syncedstore/core';
import { isString } from 'lodash';
import { computed, reactive, shallowReactive } from 'vue';

import type { Page } from '../page';
import type { PageArrow } from './arrow';
import type { IArrowCollabOutput } from './arrow-collab';

type ArrowArgs = Omit<
  ConstructorParameters<typeof PageArrow>[0],
  'page' | 'env'
>;

/** What this needs from the page: its coupling, in one line. */
type PageDeps = Pick<Page, 'collab'>;

export class PageArrows {
  readonly page: PageDeps;

  private readonly _createArrow: (args: ArrowArgs) => PageArrow;

  readonly react = reactive({
    map: shallowReactive({} as Record<string, PageArrow>),

    collab: computed(() => this.page.collab.store.arrows),

    /**
     * The arrows that leave and enter each note, by note id. Worked out from
     * the arrows' data, so it is right whether or not their views exist.
     */
    byNote: computed(() => {
      const outgoing: Record<string, string[]> = {};
      const incoming: Record<string, string[]> = {};

      for (const arrow of Object.values(this.react.map)) {
        const { source, target } = arrow.react.collab ?? {};

        if (isString(source) && source !== '') {
          (outgoing[source] ??= []).push(arrow.id);
        }
        if (isString(target) && target !== '') {
          (incoming[target] ??= []).push(arrow.id);
        }
      }

      return { outgoing, incoming };
    }),
  });

  constructor(input: {
    page: PageDeps;
    createArrow: (args: ArrowArgs) => PageArrow;
  }) {
    this.page = input.page;
    this._createArrow = input.createArrow;
  }

  fromId(arrowId: string | null): PageArrow | null {
    const arrow = this.react.map[arrowId!];

    if (arrow != null) {
      return arrow;
    } else {
      return null;
    }
  }
  fromIds(arrowIds: string[]): PageArrow[] {
    const arrowIdsSet = new Set<string>();

    const arrowsArray = [];

    for (const arrowId of arrowIds) {
      if (arrowIdsSet.has(arrowId)) {
        continue;
      }

      arrowIdsSet.add(arrowId);

      const arrow = this.fromId(arrowId);

      if (arrow != null) {
        arrowsArray.push(arrow);
      }
    }

    return arrowsArray;
  }

  create(arrowId: string, index: number) {
    let arrow = this.react.map[arrowId];

    if (arrow != null) {
      return arrow;
    }

    arrow = this._createArrow({ id: arrowId, index });

    this.react.map[arrow.id] = arrow;

    return arrow;
  }
  createAndObserveIds(arrowIds: string[]) {
    for (let index = 0; index < arrowIds.length; index++) {
      this.create(arrowIds[index], index);
    }

    (getYjsValue(arrowIds) as Y.Array<string>).observe((event) => {
      let index = 0;

      for (const delta of event.changes.delta) {
        if (delta.retain != null) {
          index += delta.retain;
        }

        if (delta.insert != null) {
          for (const arrowId of delta.insert) {
            this.create(arrowId, index);
          }
        }
      }
    });
  }

  observeMap() {
    (getYjsValue(this.react.collab) as Y.Map<IArrowCollabOutput>).observe(
      (event) => {
        for (const [arrowId, change] of event.changes.keys) {
          if (change.action !== 'delete') {
            continue;
          }

          // Remove arrow from map

          delete this.react.map[arrowId];
        }
      },
    );
  }
}
