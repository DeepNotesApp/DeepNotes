<template>
  <div
    ref="root"
    class="lightbox"
    tabindex="-1"
    role="dialog"
    aria-modal="true"
    :aria-label="alt"
    @keydown="onKeyDown"
  >
    <!-- Everything that moves the image listens on the surface; the buttons are
         its siblings, so pressing them can never start a drag. `touch-action:
         none` hands every touch to the code below instead of the browser
         (page scroll, back-swipe, page zoom). -->
    <div
      ref="surface"
      class="surface"
      :class="{
        'zoomed-in': zoomedIn,
        dragging,
      }"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerEnd"
      @pointercancel="onPointerEnd"
    >
      <img
        :src="src"
        :alt="alt"
        :width="width"
        :height="height"
        draggable="false"
        decoding="async"
        class="picture"
        :class="{ smooth }"
        :style="{
          width: `${width}px`,
          height: `${height}px`,
          transform: `translate3d(${view.x}px, ${view.y}px, 0) scale(${view.scale})`,
          visibility: ready ? 'visible' : 'hidden',
        }"
      />
    </div>

    <button
      type="button"
      class="round close"
      aria-label="Close"
      @click="emit('close')"
    >
      <X
        :size="20"
        aria-hidden="true"
      />
    </button>

    <div class="controls">
      <button
        type="button"
        class="round"
        :disabled="!canZoomOut"
        aria-label="Zoom out"
        @click="zoomBy(1 / KEY_STEP)"
      >
        <ZoomOut
          :size="20"
          aria-hidden="true"
        />
      </button>

      <button
        type="button"
        class="round"
        :disabled="!zoomedIn"
        aria-label="Fit to screen"
        @click="fit()"
      >
        <Maximize
          :size="20"
          aria-hidden="true"
        />
      </button>

      <button
        type="button"
        class="round"
        :disabled="!canZoomIn"
        aria-label="Zoom in"
        @click="zoomBy(KEY_STEP)"
      >
        <ZoomIn
          :size="20"
          aria-hidden="true"
        />
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
// A full-screen image viewer. It opens fitted to the screen; then it can be
// pinched, dragged, wheel-zoomed, or driven from the buttons and the keyboard
// (a pinch is not something everyone can do, so every gesture has a plain
// control). The gesture code is Pointer Events by hand: two pointers are a
// pinch, one is a drag. The geometry is in code/zoom/zoom-math.ts.
import { Maximize, X, ZoomIn, ZoomOut } from '@lucide/vue';
import {
  centeredView,
  clampView,
  fitScale,
  type Gesture,
  moveGesture,
  type Point,
  scaleLimits,
  type Size,
  startGesture,
  type View,
  wheelFactor,
  zoomAt,
} from 'src/features/canvas/zoom/zoom-math';
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';

const props = defineProps<{
  src: string;
  alt: string;
  width: number;
  height: number;
}>();

const emit = defineEmits<{ close: [] }>();

const KEY_STEP = 1.25;
const PAN_STEP = 80;
const TAP_MOVE = 10;
const TAP_MS = 350;

const image = computed<Size>(() => ({
  width: props.width,
  height: props.height,
}));

const root = ref<HTMLElement>();
const surface = ref<HTMLElement>();

const viewport = ref<Size>({ width: 0, height: 0 });
const view = ref<View>({ scale: 1, x: 0, y: 0 });
const ready = ref(false);
const dragging = ref(false);
// Programmatic zooms ease; a gesture follows the fingers with no lag
const smooth = ref(false);
let touched = false;

const limits = computed(() => scaleLimits(image.value, viewport.value));
const canZoomIn = computed(() => view.value.scale < limits.value.max * 0.999);
const canZoomOut = computed(() => view.value.scale > limits.value.min * 1.001);
const zoomedIn = computed(() => view.value.scale > limits.value.min * 1.001);

function setView(next: View, animate: boolean) {
  smooth.value = animate;
  view.value = next;
}

// The first size opens the viewer, later sizes keep the view valid
function onResize(size: Size) {
  if (!size.width || !size.height) {
    return;
  }

  viewport.value = size;

  if (!ready.value || !touched) {
    view.value = centeredView(fitScale(image.value, size), image.value, size);
    ready.value = true;
  } else {
    view.value = clampView(view.value, image.value, size);
  }
}

function local(event: { clientX: number; clientY: number }): Point {
  const rect = surface.value?.getBoundingClientRect();

  return {
    x: event.clientX - (rect?.left ?? 0),
    y: event.clientY - (rect?.top ?? 0),
  };
}

let cleanup: (() => void) | undefined;

onMounted(() => {
  const node = surface.value;

  if (node == null) {
    return;
  }

  const measure = () => {
    const rect = node.getBoundingClientRect();

    onResize({ width: rect.width, height: rect.height });
  };

  measure();

  const observer = new ResizeObserver(measure);
  observer.observe(node);

  // A Vue `@wheel` listener is passive: it cannot stop the page from scrolling
  const onWheel = (event: WheelEvent) => {
    event.preventDefault();
    touched = true;
    setView(
      zoomAt(
        view.value,
        view.value.scale * wheelFactor(event),
        local(event),
        image.value,
        viewport.value,
      ),
      false,
    );
  };
  // Safari's own pinch-to-zoom-the-page events: `touch-action` is not enough
  const stop = (event: Event) => event.preventDefault();

  node.addEventListener('wheel', onWheel, { passive: false });
  node.addEventListener('gesturestart', stop);
  node.addEventListener('gesturechange', stop);

  cleanup = () => {
    observer.disconnect();
    node.removeEventListener('wheel', onWheel);
    node.removeEventListener('gesturestart', stop);
    node.removeEventListener('gesturechange', stop);
  };

  root.value?.focus({ preventScroll: true });
});

onBeforeUnmount(() => cleanup?.());

// Active pointers, in the order they went down (a pinch needs a stable order)
const pointers = new Map<number, Point>();
let gesture: Gesture | null = null;
// The current touch, from the first finger down to the last up: whether it can
// still be a tap
let press = { time: 0, from: { x: 0, y: 0 }, moved: false, fingers: 0 };

function restartGesture() {
  gesture = startGesture(view.value, [...pointers.values()]);
}

function onPointerDown(event: PointerEvent) {
  if (event.pointerType === 'mouse' && event.button !== 0) {
    return;
  }

  try {
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  } catch {
    // A pointer that is already gone cannot be captured
  }

  const point = local(event);

  if (pointers.size === 0) {
    press = { time: event.timeStamp, from: point, moved: false, fingers: 0 };
  }

  pointers.set(event.pointerId, point);
  press.fingers = Math.max(press.fingers, pointers.size);
  touched = true;
  dragging.value = true;
  smooth.value = false;
  restartGesture();
}

function onPointerMove(event: PointerEvent) {
  if (!pointers.has(event.pointerId)) {
    return;
  }

  const point = local(event);

  pointers.set(event.pointerId, point);

  if (Math.hypot(point.x - press.from.x, point.y - press.from.y) > TAP_MOVE) {
    press.moved = true;
  }

  if (gesture != null) {
    view.value = moveGesture(
      gesture,
      [...pointers.values()],
      image.value,
      viewport.value,
    );
  }
}

function onPointerEnd(event: PointerEvent) {
  if (!pointers.has(event.pointerId)) {
    return;
  }

  pointers.delete(event.pointerId);

  if (pointers.size > 0) {
    // Two fingers became one: carry on dragging from where it is
    restartGesture();

    return;
  }

  gesture = null;
  dragging.value = false;

  if (event.type === 'pointercancel') {
    return;
  }

  const isTap =
    press.fingers === 1 &&
    !press.moved &&
    event.timeStamp - press.time < TAP_MS;

  // A plain click or tap (no drag, one finger) closes the viewer, on the image too
  if (isTap) {
    emit('close');
  }
}

function center(): Point {
  return { x: viewport.value.width / 2, y: viewport.value.height / 2 };
}

function zoomBy(factor: number) {
  touched = true;
  setView(
    zoomAt(
      view.value,
      view.value.scale * factor,
      center(),
      image.value,
      viewport.value,
    ),
    true,
  );
}

function fit() {
  touched = true;
  setView(centeredView(limits.value.min, image.value, viewport.value), true);
}

function panBy(dx: number, dy: number) {
  touched = true;
  setView(
    clampView(
      { ...view.value, x: view.value.x + dx, y: view.value.y + dy },
      image.value,
      viewport.value,
    ),
    true,
  );
}

// Tab stays among the buttons of the viewer, like in any modal dialog
function trapFocus(event: KeyboardEvent) {
  const buttons = [
    ...(root.value?.querySelectorAll<HTMLElement>('button:not(:disabled)') ??
      []),
  ];

  if (buttons.length === 0) {
    return;
  }

  const first = buttons[0];
  const last = buttons[buttons.length - 1];
  const active = document.activeElement;

  if (event.shiftKey && (active === first || active === root.value)) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && active === last) {
    event.preventDefault();
    first.focus();
  }
}

function onKeyDown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.preventDefault();
    emit('close');

    return;
  }

  // The page behind must not scroll
  if (
    [' ', 'PageUp', 'PageDown', 'Home', 'End'].includes(event.key) &&
    !(event.target instanceof HTMLButtonElement && event.key === ' ')
  ) {
    event.preventDefault();

    return;
  }

  if (event.key === 'Tab') {
    trapFocus(event);

    return;
  }

  if (event.ctrlKey || event.metaKey || event.altKey) {
    return;
  }

  const handled = (
    {
      '+': () => zoomBy(KEY_STEP),
      '=': () => zoomBy(KEY_STEP),
      '-': () => zoomBy(1 / KEY_STEP),
      '0': fit,
      ArrowLeft: () => panBy(PAN_STEP, 0),
      ArrowRight: () => panBy(-PAN_STEP, 0),
      ArrowUp: () => panBy(0, PAN_STEP),
      ArrowDown: () => panBy(0, -PAN_STEP),
    } as Record<string, (() => void) | undefined>
  )[event.key];

  if (handled == null) {
    return;
  }

  event.preventDefault();
  handled();
}
</script>

<style scoped>
.lightbox {
  position: fixed;
  inset: 0;
  z-index: var(--z-dialog);
  overflow: hidden;
  background: rgb(0 0 0 / 0.9);
  touch-action: none;
  outline: none;
  user-select: none;
}

.surface {
  position: absolute;
  inset: 0;
  touch-action: none;
  overscroll-behavior: contain;
  cursor: zoom-out;
}
.surface.zoomed-in {
  cursor: grab;
}
.surface.zoomed-in.dragging {
  cursor: grabbing;
}

.picture {
  position: absolute;
  top: 0;
  left: 0;
  max-width: none;
  border-radius: var(--radius);
  pointer-events: none;
  transform-origin: 0 0;
  will-change: transform;
}
.picture.smooth {
  transition: transform 0.2s ease-out;
}

.round {
  display: inline-grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border: 0;
  border-radius: 9999px;
  background: transparent;
  color: #fff;
  cursor: pointer;
}
.round:hover:not(:disabled) {
  background: rgb(255 255 255 / 0.15);
}
.round:focus-visible {
  outline: 2px solid rgb(255 255 255 / 0.6);
}
.round:disabled {
  opacity: 0.4;
  cursor: default;
}

.close {
  position: absolute;
  top: 12px;
  right: 12px;
}

.controls {
  position: absolute;
  left: 50%;
  bottom: max(16px, env(safe-area-inset-bottom));
  transform: translateX(-50%);
  display: flex;
  gap: 4px;
  padding: 4px;
  border-radius: 9999px;
  background: rgb(0 0 0 / 0.6);
  backdrop-filter: blur(4px);
}

@media (prefers-reduced-motion: reduce) {
  .picture.smooth {
    transition: none;
  }
}
</style>

<!-- Not scoped: the <Transition> that wraps this component is in the parent -->
<style>
.lightbox-fade-enter-active,
.lightbox-fade-leave-active {
  transition: opacity 0.15s;
}
.lightbox-fade-enter-from,
.lightbox-fade-leave-to {
  opacity: 0;
}
</style>
