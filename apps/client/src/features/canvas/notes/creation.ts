import { Vec2 } from '@stdlib/misc';
import { watchUntilTrue } from '@stdlib/vue';
import { nextTick } from 'vue';

import type { Page } from '../page';
import type { PageRegion } from '../regions/region';

/** What this needs from the page: its coupling, in one line. */
type PageDeps = Pick<Page, 'editing' | 'host' | 'readOnly' | 'serialization'>;

export class NoteCreation {
  readonly page: PageDeps;

  constructor(input: { page: PageDeps }) {
    this.page = input.page;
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
      this.page.host.defaultNote,
      params.region,
      params?.destIndex,
    ).notes[0];

    await nextTick();
    await watchUntilTrue(() => note.react.loaded);

    if (params.edit !== false) {
      await this.page.editing.start(note);
    }

    note.react.collab.pos.x = params?.worldPos?.x ?? 0;
    note.react.collab.pos.y = params?.worldPos?.y ?? 0;

    if (params?.center !== false) {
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
