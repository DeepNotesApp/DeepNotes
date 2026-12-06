import { getClosestPathPointPercent, listenPointerEvents } from '@stdlib/misc';
import { Vec2 } from '@stdlib/misc';
import type { PagesEnv } from 'src/features/pages/pages-env';

import type { PageClickSelection } from '../selection/click-selection';
import type { PagePos } from '../space/pos';
import type { PageArrow } from './arrow';
import type { PageArrowCreation } from './arrow-creation';

/** What grabbing an arrow needs from the page, member by member. */
export interface ArrowGrabbingPage {
  readonly readOnly: boolean;
  readonly clickSelection: Pick<PageClickSelection, 'perform'>;
  readonly pos: Pick<PagePos, 'clientToWorld'>;
  readonly arrowCreation: Pick<PageArrowCreation, 'start'>;
}

/** What it needs from the app around the page. */
type Env = Pick<PagesEnv, 'dom'>;

/**
 * Pressing on an arrow selects it, and dragging from near one of its ends
 * picks that end up to attach it somewhere else: the arrow goes and a new
 * one is started from the other end.
 */
export class ArrowGrabbing {
  readonly page: ArrowGrabbingPage;
  readonly env: Env;

  constructor(input: { page: ArrowGrabbingPage; env: Env }) {
    this.page = input.page;
    this.env = input.env;
  }

  grab(arrow: PageArrow, event: PointerEvent) {
    this.page.clickSelection.perform(arrow, event);

    if (this.page.readOnly) {
      return;
    }

    const path = this.env.dom.query<SVGPathElement>(
      `#arrow-${arrow.id} .arrow`,
    );

    if (path == null) {
      return;
    }

    const absoluteWorldPos = this.page.pos.clientToWorld(
      new Vec2(event.clientX, event.clientY),
    );

    const originWorldPos = arrow.react.interregional
      ? arrow.react.region.react.islandRoot.getOriginWorldPos()
      : arrow.react.region.getOriginWorldPos();

    if (originWorldPos == null) {
      return;
    }

    const relativeWorldPos = absoluteWorldPos.sub(originWorldPos);

    // Near the source: take that end, and keep the target's note
    const nearSource = getClosestPathPointPercent(path, relativeWorldPos) < 0.5;

    listenPointerEvents(event, {
      dragStartDistance: 5,

      dragStart: () => {
        this.page.arrowCreation.start({
          anchorNote: nearSource
            ? arrow.react.targetNote
            : arrow.react.sourceNote,
          looseEndpoint: nearSource ? 'source' : 'target',
          baseArrow: arrow,
          event,
        });

        arrow.delete();
      },
    });
  }
}
