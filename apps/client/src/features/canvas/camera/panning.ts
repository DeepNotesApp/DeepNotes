import { listenPointerEvents } from '@stdlib/misc';
import { Vec2 } from '@stdlib/misc';
import { reactive } from 'vue';

import type { Page } from '../page';

/** What this needs from the page: its coupling, in one line. */
type PageDeps = Pick<Page, 'camera' | 'fixDisplay' | 'pos'>;

export class PagePanning {
  readonly page: PageDeps;

  currentPos: Vec2 = new Vec2();

  private readonly react = reactive({
    active: false,
  });

  cancelPointerEvents?: () => void;

  constructor(input: { page: PageDeps }) {
    this.page = input.page;
  }

  get active() {
    return this.react.active;
  }

  start(event: PointerEvent) {
    this.currentPos = this.page.pos.eventToClient(event);

    this.cancelPointerEvents = listenPointerEvents(event, {
      move: this._update,
      up: this._finish,
    });
  }

  private _update = (event: PointerEvent) => {
    this.react.active = true;

    const clientPos = this.page.pos.eventToClient(event);

    this.page.camera.pos = this.page.camera.pos.sub(
      clientPos.sub(this.currentPos).divScalar(this.page.camera.zoom),
    );

    this.currentPos = clientPos;

    this.page.fixDisplay();
  };

  private _finish = () => {
    // setTimeout necessary to prevent middle-click link opening

    setTimeout(() => {
      this.react.active = false;
    });
  };

  cancel = () => {
    this.cancelPointerEvents?.();

    this._finish();
  };
}
