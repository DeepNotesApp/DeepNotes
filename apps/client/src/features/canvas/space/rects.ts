import { Rect } from '@stdlib/misc';
import { Vec2 } from '@stdlib/misc';
import type { PageEnv } from 'src/features/canvas/page-env';

import type { Page } from '../page';
import { getCoveredBands, getDisplayRect } from './display';

/** What this needs from the page: its coupling, in one line. */
type PageDeps = Pick<Page, 'pos'>;

/** What this needs from the app around the page. */
type Env = Pick<PageEnv, 'dom'>;

export class PageRects {
  readonly page: PageDeps;
  readonly env: Env;

  constructor(input: { page: PageDeps; env: Env }) {
    this.page = input.page;
    this.env = input.env;
  }

  get pos() {
    return this.page.pos;
  }

  fromDisplay() {
    return getDisplayRect(this.env.dom);
  }
  coveredBands() {
    return getCoveredBands(this.env.dom);
  }
  fromDOM(domRect: DOMRect) {
    return new Rect(
      new Vec2(domRect.left, domRect.top),
      new Vec2(domRect.right, domRect.bottom),
    );
  }

  clientToWorld(clientRect: Rect): Rect {
    return new Rect(
      this.pos.clientToWorld(clientRect.topLeft),
      this.pos.clientToWorld(clientRect.bottomRight),
    );
  }
  worldToClient(worldRect: Rect): Rect {
    return new Rect(
      this.pos.worldToClient(worldRect.topLeft),
      this.pos.worldToClient(worldRect.bottomRight),
    );
  }

  displayToWorld(displayRect: Rect): Rect {
    return new Rect(
      this.pos.displayToWorld(displayRect.topLeft),
      this.pos.displayToWorld(displayRect.bottomRight),
    );
  }
  worldToDisplay(worldRect: Rect): Rect {
    return new Rect(
      this.pos.worldToDisplay(worldRect.topLeft),
      this.pos.worldToDisplay(worldRect.bottomRight),
    );
  }

  displayToClient(displayRect: Rect): Rect {
    return new Rect(
      this.pos.displayToClient(displayRect.topLeft),
      this.pos.displayToClient(displayRect.bottomRight),
    );
  }
  clientToDisplay(clientRect: Rect): Rect {
    return new Rect(
      this.pos.clientToDisplay(clientRect.topLeft),
      this.pos.clientToDisplay(clientRect.bottomRight),
    );
  }
}
