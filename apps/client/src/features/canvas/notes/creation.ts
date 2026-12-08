import { Vec2 } from '@stdlib/misc';
import { watchUntilTrue } from '@stdlib/vue';
import { nextTick } from 'vue';

import type { Page } from '../page';
import type { PageHost } from '../page-host';
import type { PageRegion } from '../regions/region';

/** What this needs from the page: its coupling, in one line. */
type PageDeps = Pick<Page, 'editing' | 'readOnly' | 'serialization'>;

/** The note new ones are made from. */
type Defaults = Pick<PageHost, 'defaultNote'>;

export class NoteCreation {
  readonly page: PageDeps;
  readonly defaults: Defaults;

  constructor(input: { page: PageDeps; defaults: Defaults }) {
    this.page = input.page;
    this.defaults = input.defaults;
  }

  /** Makes a note from the default one, and starts editing it. */
  async create(params: {
    region: PageRegion;
    worldPos?: Vec2;
    center?: boolean;
    destIndex?: number;
    edit?: boolean;
  }) {
    if (this.page.readOnly) {
      return;
    }

    const note = this.page.serialization.deserialize(
      this.defaults.defaultNote,
      params.region,
      params.destIndex,
    ).notes[0];

    // In place before it is drawn: focusing a note that is somewhere else
    // makes the browser scroll there
    note.react.collab.pos.x = params.worldPos?.x ?? 0;
    note.react.collab.pos.y = params.worldPos?.y ?? 0;

    // Nothing is awaited before this: iOS needs the focus within the tap
    if (params.edit !== false) {
      await this.page.editing.start(note);
    }

    await nextTick();
    await watchUntilTrue(() => note.react.loaded);

    // Centering needs the size, known only once it is drawn
    if (params.center !== false) {
      const worldSize = note.getWorldRect('note-frame')?.size;

      if (worldSize != null) {
        const newPos = new Vec2(note.react.collab.pos).add(
          worldSize.mul(new Vec2(note.react.collab.anchor).subScalar(0.5)),
        );

        note.react.collab.pos.x = newPos.x;
        note.react.collab.pos.y = newPos.y;
      }
    }

    return note;
  }
}
