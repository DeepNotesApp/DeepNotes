<template>
  <div
    data-density="compact"
    class="pages-layout relative flex h-full overflow-hidden"
  >
    <LeftSidebar v-if="!pagesStore().loading" />

    <!-- Its layers stay below the sidebars, which cover it on a phone -->
    <div class="relative isolate flex min-w-0 flex-1 flex-col">
      <TopBar v-if="!pagesStore().loading" />

      <MainContent />
    </div>

    <RightSidebar v-if="!pagesStore().loading" />

    <router-view />
  </div>

  <TableContextMenu v-if="!pagesStore().loading" />

  <LoadingOverlay v-if="pagesStore().loading" />
</template>

<script setup lang="ts">
import { watchUntilTrue } from '@stdlib/vue';
import { appRuntime, closePages } from 'src/core/app-runtime-state';
import { appStore, pagesStore } from 'src/core/stores';
import { useKeyStateTracking } from 'src/features/canvas/use-key-state-tracking';
import MainContent from 'src/features/page-view/MainContent.vue';
import { useEditingOnTyping } from 'src/features/pages/composables/use-editing-on-typing';
import { useElementPasting } from 'src/features/pages/composables/use-element-pasting';
import { useImagePasting } from 'src/features/pages/composables/use-image-pasting';
import { useMiddleClickPastePrevention } from 'src/features/pages/composables/use-middle-click-paste-prevention';
import { usePageNavigationInterception } from 'src/features/pages/composables/use-page-navigation-interception';
import { useTableContextMenu } from 'src/features/pages/composables/use-table-context-menu';
import { useTouchscreenPointerCaptureRelease } from 'src/features/pages/composables/use-touchscreen-pointer-capture-release';
import { useWindowResizeListener } from 'src/features/pages/composables/use-window-resize-listener';
import RightSidebar from 'src/features/properties/RightSidebar.vue';
import LeftSidebar from 'src/features/sidebar/LeftSidebar.vue';
import TopBar from 'src/features/toolbar/TopBar.vue';
import { useKeyboardShortcuts } from 'src/features/toolbar/use-keyboard-shortcuts';
import LoadingOverlay from 'src/shared/ui/spinner/LoadingOverlay.vue';
import { onMounted, onUnmounted } from 'vue';

import TableContextMenu from './TableContextMenu.vue';

// Pages application

onMounted(async () => {
  await watchUntilTrue(() => !appStore().loading);

  await appRuntime.pages.loadUserData();
});

// Once the views inside are gone: they read the page system while unmounting
onUnmounted(() => {
  closePages();
});

if (process.env.CLIENT) {
  useTouchscreenPointerCaptureRelease();
  useKeyboardShortcuts(appRuntime.pages);
  useEditingOnTyping(appRuntime.pages);
  useElementPasting(appRuntime.pages);
  useImagePasting(appRuntime.pages);
  usePageNavigationInterception(appRuntime.pages);
  useMiddleClickPastePrevention();
  useTableContextMenu();
  useWindowResizeListener();
  useKeyStateTracking();
}
</script>

<style>
* {
  user-select: none;
}
/* Safari does not even let one type in a field without it */
input,
textarea {
  user-select: text;
}

body {
  overscroll-behavior-y: contain; /* Prevent pull-to-refresh */

  overflow: hidden;

  position: fixed;
}
</style>
