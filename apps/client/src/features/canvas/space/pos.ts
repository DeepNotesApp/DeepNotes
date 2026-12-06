import { Vec2 } from '@stdlib/misc';
import type { PagesEnv } from 'src/features/pages/pages-env';

import type { Page } from '../page';
import { getDisplayRect } from './display';

/** What this needs from the page: its coupling, in one line. */
type PageDeps = Pick<Page, 'camera'>;

/** What this needs from the app around the page. */
type Env = Pick<PagesEnv, 'dom'>;

export class PagePos {
  readonly page: PageDeps;
  readonly env: Env;

  constructor(input: { page: PageDeps; env: Env }) {
    this.page = input.page;
    this.env = input.env;
  }

  get camera() {
    return this.page.camera;
  }

  eventToClient(event: MouseEvent): Vec2 {
    return new Vec2(event.clientX, event.clientY);
  }
  eventToDisplay(event: MouseEvent): Vec2 {
    return this.clientToDisplay(this.eventToClient(event));
  }
  eventToWorld(event: MouseEvent): Vec2 {
    return this.clientToWorld(this.eventToClient(event));
  }

  clientToDisplay(clientPos: Vec2): Vec2 {
    const displayRect = getDisplayRect(this.env.dom);

    return clientPos.sub(displayRect.topLeft);
  }
  displayToClient(displayPos: Vec2): Vec2 {
    const displayRect = getDisplayRect(this.env.dom);

    return displayPos.add(displayRect.topLeft);
  }

  displayToWorld(displayPos: Vec2): Vec2 {
    const displayRect = getDisplayRect(this.env.dom);

    return new Vec2(
      this.camera.pos.x +
        (displayPos.x - displayRect.size.x / 2) / this.camera.zoom,
      this.camera.pos.y +
        (displayPos.y - displayRect.size.y / 2) / this.camera.zoom,
    );
  }
  worldToDisplay(worldPos: Vec2): Vec2 {
    const displayRect = getDisplayRect(this.env.dom);

    return new Vec2(
      displayRect.size.x / 2 +
        (worldPos.x - this.camera.pos.x) * this.camera.zoom,
      displayRect.size.y / 2 +
        (worldPos.y - this.camera.pos.y) * this.camera.zoom,
    );
  }

  clientToWorld(clientPos: Vec2): Vec2 {
    return this.displayToWorld(this.clientToDisplay(clientPos));
  }
  worldToClient(worldPos: Vec2): Vec2 {
    return this.displayToClient(this.worldToDisplay(worldPos));
  }
}
