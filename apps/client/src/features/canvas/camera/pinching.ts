import type { Vec2 } from '@stdlib/misc';
import { listenPointerEvents } from '@stdlib/misc';
import type { ComputedRef, UnwrapNestedRefs, WatchStopHandle } from 'vue';
import { computed, reactive, watch } from 'vue';

import type { Page } from '../page';

/** What this needs from the page: its coupling, in one line. */
type PageDeps = Pick<
  Page,
  | 'boxSelection'
  | 'camera'
  | 'dragging'
  | 'fixDisplay'
  | 'panning'
  | 'pos'
  | 'selection'
  | 'sizes'
>;

export interface IPinchingReact {
  pointers: Record<string, Vec2>;

  active: ComputedRef<boolean>;
}

export class PagePinching {
  readonly page: PageDeps;

  private readonly react: UnwrapNestedRefs<IPinchingReact>;

  displayCenterPos!: Vec2;
  displayDistance!: number;

  unwatchActive?: WatchStopHandle;

  constructor(input: { page: PageDeps }) {
    this.page = input.page;

    this.react = reactive({
      pointers: {},

      active: computed(() => {
        return Object.keys(this.react.pointers).length >= 2;
      }),
    });

    this.unwatchActive = watch(
      () => this.react.active,
      () => {
        if (this.react.active) {
          this.page.panning.cancel();
          this.page.dragging.cancel();
          this.page.boxSelection.cancel();

          this.page.selection.clear();

          const { displayCenterPos, displayDistance } =
            this._getCenterAndDistance();

          this.displayCenterPos = displayCenterPos;
          this.displayDistance = displayDistance;

          document.addEventListener('pointermove', this._update);
        } else {
          document.removeEventListener('pointermove', this._update);
        }
      },
    );
  }

  get active() {
    return this.react.active;
  }

  destroy() {
    this.unwatchActive?.();
  }

  private _getCenterAndDistance() {
    const pointers = Object.values(this.react.pointers);

    const displayCenterPos = pointers[0].lerp(pointers[1], 0.5);
    const displayDistance = pointers[0].sub(pointers[1]).length();

    return { displayCenterPos, displayDistance };
  }

  addPointer(downEvent: PointerEvent) {
    const updateFunc = (event: PointerEvent) => {
      const displayPos = this.page.pos.eventToDisplay(event);

      this.react.pointers[event.pointerId] = displayPos;
    };

    updateFunc(downEvent);

    listenPointerEvents(downEvent, {
      move: updateFunc,
      up: this.removePointer,
    });
  }
  removePointer = (upEvent: PointerEvent) => {
    delete this.react.pointers[upEvent.pointerId];
  };

  private _update = (event: PointerEvent) => {
    if (!(event.pointerId in this.react.pointers)) {
      return;
    }

    // Compute center and distance

    const { displayCenterPos, displayDistance } = this._getCenterAndDistance();

    // Compute ratio

    const ratio = displayDistance / this.displayDistance;

    // Camera position update

    const centerOffset = this.page.sizes.screenToWorld2D(
      displayCenterPos.sub(this.displayCenterPos),
    );

    const worldCenterPos = this.page.pos.displayToWorld(displayCenterPos);

    this.page.camera.pos.x =
      worldCenterPos.x -
      centerOffset.x +
      (this.page.camera.pos.x - worldCenterPos.x) / ratio;
    this.page.camera.pos.y =
      worldCenterPos.y -
      centerOffset.y +
      (this.page.camera.pos.y - worldCenterPos.y) / ratio;

    // Camera zoom update

    this.page.camera.zoom = this.page.camera.zoom * ratio;

    this.displayCenterPos = displayCenterPos;
    this.displayDistance = displayDistance;

    this.page.fixDisplay();
  };
}
