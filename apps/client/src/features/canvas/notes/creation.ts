import { Vec2 } from '@stdlib/misc';
import { watchUntilTrue } from '@stdlib/vue';
import { nextTick } from 'vue';

import type { Page } from '../page';
import type { PageEnv } from '../page-env';
import type { PageHost } from '../page-host';
import type { PageRegion } from '../regions/region';

/** What this needs from the page: its coupling, in one line. */
type PageDeps = Pick<Page, 'editing' | 'readOnly' | 'serialization'>;

/** The note new ones are made from. */
type Defaults = Pick<PageHost, 'defaultNote'>;

/** What this needs from the app around the page. */
type Env = Pick<PageEnv, 'holdKeyboard'>;

export class NoteCreation {
  readonly page: PageDeps;
  readonly defaults: Defaults;
  readonly env: Env;

  constructor(input: { page: PageDeps; defaults: Defaults; env: Env }) {
    this.page = input.page;
    this.defaults = input.defaults;
    this.env = input.env;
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

    // Before anything is awaited: this has to happen within the user's tap
    const releaseKeyboard =
      params.edit !== false ? this.env.holdKeyboard() : undefined;

    try {
      const note = this.page.serialization.deserialize(
        this.defaults.defaultNote,
        params.region,
        params.destIndex,
      ).notes[0];

      // In place before it is drawn: focusing a note that is somewhere else
      // makes the browser scroll there
      note.react.collab.pos.x = params.worldPos?.x ?? 0;
      note.react.collab.pos.y = params.worldPos?.y ?? 0;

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

      if (params.edit !== false) {
        await this.page.editing.start(note);
      }

      return note;
    } finally {
      releaseKeyboard?.();
    }
  }
}
