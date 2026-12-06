<template>
  <q-layout
    class="pages-layout"
    view="lHr lpR fFf"
  >
    <template v-if="!pagesStore().loading">
      <TopBar />

      <LeftSidebar />
      <RightSidebar />
    </template>

    <MainContent />

    <router-view />
  </q-layout>

  <TableContextMenu v-if="!pagesStore().loading" />

  <LoadingOverlay v-if="pagesStore().loading" />
</template>

<script setup lang="ts">
import { sleep } from '@stdlib/misc';
import { watchUntilTrue } from '@stdlib/vue';
import { appRuntime } from 'src/core/app-runtime-state';
import { $quasar } from 'src/core/helpers';
import { appStore, pagesStore, uiStore } from 'src/core/stores';
import MainContent from 'src/features/canvas/MainContent.vue';
import RightSidebar from 'src/features/canvas/properties/RightSidebar.vue';
import { useEditingOnTyping } from 'src/features/pages/composables/use-editing-on-typing';
import { useElementPasting } from 'src/features/pages/composables/use-element-pasting';
import { useImagePasting } from 'src/features/pages/composables/use-image-pasting';
import { useKeyStateTracking } from 'src/features/pages/composables/use-key-state-tracking';
import { useKeyboardShortcuts } from 'src/features/pages/composables/use-keyboard-shortcuts';
import { useMiddleClickPastePrevention } from 'src/features/pages/composables/use-middle-click-paste-prevention';
import { usePageNavigationInterception } from 'src/features/pages/composables/use-page-navigation-interception';
import { useTableContextMenu } from 'src/features/pages/composables/use-table-context-menu';
import { useTouchscreenPointerCaptureRelease } from 'src/features/pages/composables/use-touchscreen-pointer-capture-release';
import { useWindowResizeListener } from 'src/features/pages/composables/use-window-resize-listener';
import LeftSidebar from 'src/features/pages/sidebar/LeftSidebar.vue';
import TopBar from 'src/features/toolbar/TopBar.vue';
import LoadingOverlay from 'src/shared/components/LoadingOverlay.vue';
import { onBeforeUnmount, onMounted, watch } from 'vue';

import TableContextMenu from './TableContextMenu.vue';

// Pages application

onMounted(async () => {
  await watchUntilTrue(() => !appStore().loading);

  await appRuntime.pages.loadUserData();
});

onBeforeUnmount(() => {
  appRuntime.pages.destroy();
  appRuntime.pages = undefined as any;
});

if (process.env.CLIENT) {
  useTouchscreenPointerCaptureRelease();
  useKeyboardShortcuts(appRuntime.pages);
  useEditingOnTyping(appRuntime.pages);
  useElementPasting(appRuntime.pages);
  useImagePasting(appRuntime.pages);
  usePageNavigationInterception(appRuntime.pages);
  useMiddleClickPastePrevention();
  useTableContextMenu(appRuntime.pages);
  useWindowResizeListener();
  useKeyStateTracking();
}

const stopWatch = watch(
  [
    () => appRuntime.pages.react.tutorialStep,
    () => uiStore().rightSidebarExpanded,
  ],
  async () => {
    await sleep();

    if (appRuntime.pages.react.isNewUser) {
      if (appRuntime.pages.react.tutorialStep === 2) {
        document.querySelector('.collapsible-checkbox')?.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        });
      } else if (appRuntime.pages.react.tutorialStep === 3) {
        document.querySelector('.container-checkbox')?.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        });
      } else if (appRuntime.pages.react.tutorialStep === 4) {
        document.querySelector('.new-page-button')?.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        });
      } else if (appRuntime.pages.react.tutorialStep === 6) {
        $quasar().notify({
          html: true,
          message: "These were the basics of DeepNotes.<br/>You're good to go!",
          color: 'deep-purple-7',
        });

        stopWatch();
      }
    }
  },
);
</script>

<style>
* {
  user-select: none;
}

body {
  overscroll-behavior-y: contain; /* Prevent pull-to-refresh */

  overflow: hidden;

  position: fixed;
}
</style>

<style lang="scss" scoped>
.pages-layout :deep() {
  .q-drawer {
    &.q-drawer--mini {
      .q-item {
        justify-content: normal !important;
        padding-left: 16px !important;
      }

      ::-webkit-scrollbar {
        width: 8px;
      }
    }

    .q-item {
      justify-content: normal !important;
      padding-left: 16px !important;
    }
  }

  .q-page-container {
    transition:
      padding-left 0.2s ease,
      padding-right 0.2s ease;
  }
}
</style>
