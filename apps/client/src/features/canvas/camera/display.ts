import { Vec2 } from '@stdlib/misc';
import type { PagesEnv } from 'src/features/pages/pages-env';

import type { Page } from '../page';

/** What this needs from the page. */
type PageDeps = Pick<Page, 'camera' | 'id' | 'sizes'>;

/** What this needs from the app around the page. */
type Env = Pick<PagesEnv, 'dom'>;

/**
 * Keeps the camera true to what is on screen: when the page's world element
 * has drifted from its screen (a scrolled container, a moved layout), the
 * camera takes up the difference so nothing seems to jump.
 */
export class PageDisplay {
  readonly page: PageDeps;
  readonly env: Env;

  constructor(input: { page: PageDeps; env: Env }) {
    this.page = input.page;
    this.env = input.env;
  }

  fix() {
    const pageElem = this.env.dom.query(
      `.display-screens[data-page-id="${this.page.id}"]`,
    );
    const worldElem = this.env.dom.query(
      `.display-world[data-page-id="${this.page.id}"]`,
    );

    if (pageElem == null || worldElem == null) {
      return;
    }

    const pageRect = pageElem.getBoundingClientRect();
    const worldRect = worldElem.getBoundingClientRect();

    if (worldRect.x !== pageRect.x || worldRect.y !== pageRect.y) {
      this.page.camera.pos = this.page.camera.pos.add(
        this.page.sizes.screenToWorld2D(
          new Vec2(pageRect.x, pageRect.y).sub(
            new Vec2(worldRect.x, worldRect.y),
          ),
        ),
      );

      pageElem.style.position = 'static';

      setTimeout(() => {
        pageElem.style.position = 'absolute';
      });
    }
  }
}
