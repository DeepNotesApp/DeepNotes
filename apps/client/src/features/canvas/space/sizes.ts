import { Vec2 } from '@stdlib/misc';

import type { Page } from '../page';

/** What this needs from the page: its coupling, in one line. */
type PageDeps = Pick<Page, 'camera'>;

export class PageSizes {
  readonly page: PageDeps;

  constructor(input: { page: PageDeps }) {
    this.page = input.page;
  }

  get camera() {
    return this.page.camera;
  }

  screenToWorld1D(screenSize: number): number {
    return screenSize / this.camera.zoom;
  }
  worldToScreen1D(worldSize: number): number {
    return worldSize * this.camera.zoom;
  }

  screenToWorld2D(screenSize: Vec2): Vec2 {
    return new Vec2(
      this.screenToWorld1D(screenSize.x),
      this.screenToWorld1D(screenSize.y),
    );
  }
  worldToScreen2D(worldSize: Vec2): Vec2 {
    return new Vec2(
      this.worldToScreen1D(worldSize.x),
      this.worldToScreen1D(worldSize.y),
    );
  }
}
