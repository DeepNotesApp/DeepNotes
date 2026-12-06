<template>
  <router-view></router-view>

  <LoadingOverlay v-if="appStore().loading" />
</template>

<script setup lang="ts">
import { useEventListener } from '@vueuse/core';
import { appStore, authStore, uiStore } from 'src/core/stores';
import LoadingOverlay from 'src/shared/components/LoadingOverlay.vue';
import { useMeta } from 'src/shared/utils/use-meta';
import { onMounted, watchPostEffect } from 'vue';

import { isCtrlDown } from './shared/utils/misc';

useMeta(() => ({
  title: 'DeepNotes - Deeply-Nested Infinite Canvases',

  meta: {
    description: {
      name: 'description',
      content:
        'DeepNotes is an open source, end-to-end encrypted infinite canvas tool with deep page nesting and realtime collaboration. Create mind maps, diagrams, kanban boards, and more.',
    },
  },
}));

onMounted(() => {
  appStore().loading = false;
});

// Prevent touchpad pinch-to-zoom

useEventListener(
  globalThis.window,
  'wheel',
  (event) => {
    let isTouchpad = false;

    // Chromium's legacy field: a mouse wheel notch is exactly 120
    const { wheelDeltaY } = event as WheelEvent & { wheelDeltaY?: number };

    if (wheelDeltaY) {
      if (Math.abs(wheelDeltaY) !== 120) {
        isTouchpad = true;
      }
    } else if (event.deltaMode === 0) {
      isTouchpad = true;
    }

    if (!isTouchpad) {
      return;
    }

    if (isCtrlDown(event)) {
      event.preventDefault();
    }
  },
  { passive: false },
);

// Prevent pinch-to-zoom of the page on iOS Safari, which ignores `user-scalable=no`.
// Canvases and the image lightbox zoom themselves from pointer events.

for (const type of ['gesturestart', 'gesturechange', 'gestureend']) {
  useEventListener(
    globalThis.document,
    type,
    (event) => event.preventDefault(),
    {
      passive: false,
    },
  );
}

// Sync auth and UI stores

watchPostEffect(() => (uiStore().loggedIn = authStore().loggedIn));

// Resize listener

const onWindowResize = () => {
  uiStore().width = window.innerWidth;
  uiStore().height = window.innerHeight;
};

onMounted(onWindowResize);

useEventListener(globalThis.window, 'resize', onWindowResize);
</script>

<style>
* {
  font-family: var(--font-sans);

  box-sizing: border-box;

  box-shadow: none !important;
}

/* Quasar >= 2.14 wraps icon ligature text in a <span>, which the rule above
   would give the text font, so the icon font must be inherited back */
.q-icon * {
  font-family: inherit;
}
*::before {
  box-shadow: none !important;
}
*::after {
  box-shadow: none !important;
}

html,
body,
#q-app {
  height: 100%;
}

#q-app {
  padding-top: env(safe-area-inset-top);
  padding-right: env(safe-area-inset-right);
  padding-bottom: env(safe-area-inset-bottom);
  padding-left: env(safe-area-inset-left);
}

.q-layout,
.q-page {
  min-height: 100% !important; /* necessary */
}

.q-header,
.q-drawer {
  position: absolute;
}

body {
  color: var(--foreground) !important;
  background: var(--background);
}

code *,
kbd *,
pre *,
samp * {
  font-family: var(--font-mono);
}

html {
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}

.q-page {
  min-height: initial;
  isolation: isolate;
}

a {
  text-decoration: none;
}

h1,
h2,
h3 {
  line-height: unset;
  letter-spacing: unset;
  font-weight: bold;
}
h1 {
  font-size: 2.5em;
}
h2 {
  font-size: 1.75em;
}
h3 {
  font-size: 1.25em;
}

.q-dark {
  color: inherit;
}

.text-white {
  color: inherit !important;
}

/* Text on a filled brand color, readable in both themes (tokens.css) */
.bg-primary,
.q-btn.bg-primary {
  color: var(--primary-foreground) !important;
}

.q-notifications__list {
  z-index: 2147483647;
}
.q-notification {
  z-index: 2147483647;
}

.disabled,
.disabled *,
[disabled],
[disabled] *,
.q-field--disabled * {
  cursor: auto !important;
}

.q-field__label {
  color: var(--muted-foreground);
}

.q-layout__section--marginal {
  color: inherit;
}

/* Lists */

.q-list {
  user-select: none;
}

.q-list--dark,
.q-item--dark {
  color: var(--foreground);
}

.q-item__section--side {
  min-width: 0px;
}
</style>
