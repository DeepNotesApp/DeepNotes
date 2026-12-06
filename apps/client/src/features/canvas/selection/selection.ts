import { Vec2 } from '@stdlib/misc';
import type { ComputedRef, UnwrapNestedRefs } from 'vue';
import { computed, reactive } from 'vue';

import type { PageArrow } from '../arrows/arrow';
import type { PageElem } from '../elems/elem';
import type { PageNote } from '../notes/note';
import type { Page } from '../page';
import type { PageRegion } from '../regions/region';

/** What this needs from the page: its coupling, in one line. */
type PageDeps = Pick<
  Page,
  'activeElem' | 'activeRegion' | 'arrows' | 'collab' | 'notes'
>;

export interface ISelectionReact {
  noteSet: Record<string, boolean>;
  arrowSet: Record<string, boolean>;

  noteIds: ComputedRef<string[]>;
  arrowIds: ComputedRef<string[]>;

  notes: ComputedRef<PageNote[]>;
  arrows: ComputedRef<PageArrow[]>;

  elems: ComputedRef<(PageNote | PageArrow)[]>;
}

export class PageSelection {
  readonly page: PageDeps;

  private readonly react: UnwrapNestedRefs<ISelectionReact>;

  constructor(input: { page: PageDeps }) {
    this.page = input.page;

    this.react = reactive({
      noteSet: {},
      arrowSet: {},

      noteIds: computed(() => Object.keys(this.react.noteSet)),
      arrowIds: computed(() => Object.keys(this.react.arrowSet)),

      notes: computed(() =>
        this.page.notes.fromIds(this.react.noteIds, this.page.activeRegion.id),
      ),
      arrows: computed(() => this.page.arrows.fromIds(this.react.arrowIds)),

      elems: computed(() =>
        (this.react.notes as (PageNote | PageArrow)[]).concat(
          this.react.arrows,
        ),
      ),
    });
  }

  // Shorter ways to the computed values above
  get noteIds() {
    return this.react.noteIds;
  }
  get arrowIds() {
    return this.react.arrowIds;
  }
  get notes() {
    return this.react.notes;
  }
  get arrows() {
    return this.react.arrows;
  }
  get elems() {
    return this.react.elems;
  }

  has(elem: PageElem): boolean {
    if (elem.type == null) {
      return false;
    }

    return elem.id in this.react[`${elem.type}Set`];
  }

  clear(region?: PageRegion) {
    this.page.collab.doc.transact(() => {
      for (const elem of this.react.elems) {
        this.remove(elem);
      }

      this.react.noteSet = {};
      this.react.arrowSet = {};

      this.page.activeElem.clear();

      if (region !== undefined) {
        this.page.activeRegion.set(region);
      }
    });
  }

  add(...elems: PageElem[]) {
    this.page.collab.doc.transact(() => {
      for (const elem of elems) {
        if (elem.react.selected || elem.type == null) {
          continue;
        }

        if (
          elem.type === 'note' &&
          elem.react.region !== this.page.activeRegion.value
        ) {
          this.clear(elem.react.region);
        }

        this.react[`${elem.type}Set`][elem.id] = true;

        if (elem.type === 'note') {
          (elem as PageNote).bringToTop();
        }
      }

      const last = elems.at(-1);

      if (last != null && this.page.activeElem.value !== last) {
        this.page.activeElem.set(last);
      }
    });
  }
  /** Makes it the active element, selecting it first if it is not selected. */
  activate(elem: PageElem | null) {
    if (elem != null && !elem.react.selected) {
      this.add(elem);
    } else {
      this.page.activeElem.set(elem);
    }
  }

  remove(...elems: PageElem[]) {
    this.page.collab.doc.transact(() => {
      for (const elem of elems) {
        if (!elem.react.selected || elem.type == null) {
          continue;
        }

        delete this.react[`${elem.type}Set`][elem.id];

        if (elem.react.active) {
          this.page.activeElem.set(this.react.elems.at(-1) ?? null);
        }
      }
    });
  }

  set(...elems: PageElem[]) {
    this.page.collab.doc.transact(() => {
      this.clear();

      this.add(...elems);
    });
  }

  selectAll() {
    const elemsToSelect: PageElem[] = [];

    const rootMap = new Map<PageNote, PageNote>();

    const descendantArrows: PageArrow[] = [];

    const processDescendants = (root: PageNote, note: PageNote) => {
      rootMap.set(note, root);

      descendantArrows.push(
        ...this.page.arrows.fromIds([
          ...note.incomingArrowIds,
          ...note.outgoingArrowIds,
        ]),
      );

      for (const child of note.react.notes) {
        processDescendants(root, child);
      }
    };

    // Add root notes and arrows and gather descendant arrows

    for (const note of this.page.activeRegion.value.react.notes) {
      elemsToSelect.push(note);

      elemsToSelect.push(
        ...this.page.arrows.fromIds([
          ...note.incomingArrowIds,
          ...note.outgoingArrowIds,
        ]),
      );

      processDescendants(note, note);
    }

    // Add interregional arrows

    for (const arrow of descendantArrows) {
      const sourceRootNote = rootMap.get(arrow.react.sourceNote);
      const targetRootNote = rootMap.get(arrow.react.targetNote);

      if (
        sourceRootNote != null &&
        targetRootNote != null &&
        sourceRootNote !== targetRootNote
      ) {
        elemsToSelect.push(arrow);
      }
    }

    this.add(...new Set(elemsToSelect));
  }

  shift(shift: Vec2) {
    this.page.collab.doc.transact(() => {
      for (const note of this.react.notes) {
        const newPos = new Vec2(note.react.collab.pos).add(shift);

        note.react.collab.pos.x = newPos.x;
        note.react.collab.pos.y = newPos.y;
      }
    });
  }

  /**
   * Moves the selected notes (and the arrows that would cross) to a region.
   * A note cannot go into itself or into what it holds: that would cut it,
   * with everything inside, from the page, so nothing is moved then.
   */
  moveToRegion(region: PageRegion, afterId?: string) {
    for (
      let holder: PageRegion | undefined = region;
      holder?.type === 'note';
      holder = holder.react.region
    ) {
      if (this.react.notes.includes(holder)) {
        return;
      }
    }

    const oldActiveElem = this.page.activeElem.value;

    const notesSet = new Set(this.react.notes);
    const arrowsSet = new Set<PageArrow>();

    for (const note of this.react.notes) {
      for (const arrow of this.page.arrows.fromIds(
        Array.from(note.incomingArrowIds),
      )) {
        if (arrow.react.region !== region) {
          arrowsSet.add(arrow);
        }
      }

      for (const arrow of this.page.arrows.fromIds(
        Array.from(note.outgoingArrowIds),
      )) {
        if (arrow.react.region !== region) {
          arrowsSet.add(arrow);
        }
      }
    }

    const notesArray = Array.from(notesSet);
    const arrowsArray = Array.from(arrowsSet);

    notesArray.sort((a, b) => b.react.index - a.react.index);
    arrowsArray.sort((a, b) => b.react.index - a.react.index);

    this.page.collab.doc.transact(() => {
      for (const note of notesArray) {
        note.moveToRegion(region, afterId);
      }

      for (const arrow of arrowsArray) {
        arrow.moveToRegion(region);
      }
    });

    this.page.activeRegion.set(region);

    this.add(...notesArray, ...arrowsArray);

    this.activate(oldActiveElem);
  }
}
