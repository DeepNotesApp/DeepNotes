<template>
  <TooltipProvider
    :delay-duration="300"
    disable-hoverable-content
    ignore-non-keyboard-focus
  >
    <router-view></router-view>

    <LoadingOverlay v-if="appStore().loading" />

    <DialogHost />
    <ToastHost />
  </TooltipProvider>
</template>

<script setup lang="ts">
import { useEventListener } from '@vueuse/core';
import { TooltipProvider } from 'reka-ui';
import { appStore, authStore, uiStore } from 'src/core/stores';
import LoadingOverlay from 'src/shared/components/LoadingOverlay.vue';
import DialogHost from 'src/shared/ui/dialog/DialogHost.vue';
import ToastHost from 'src/shared/ui/toast/ToastHost.vue';
import { SITE_DESCRIPTION, SITE_TITLE } from 'src/shared/utils/social-meta';
import { useMeta } from 'src/shared/utils/use-meta';
import { onMounted, watchPostEffect } from 'vue';

import { isCtrlDown } from './shared/utils/misc';

useMeta(() => ({
  title: SITE_TITLE,

  meta: {
    description: { name: 'description', content: SITE_DESCRIPTION },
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
