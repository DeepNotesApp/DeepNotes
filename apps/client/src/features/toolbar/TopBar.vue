<template>
  <header class="top-bar">
    <div class="bar">
      <IconButton
        tooltip="Sidebar"
        icon="mdi-page-layout-sidebar-left"
        :active="uiStore().leftSidebarExpanded"
        @click="uiStore().toggleLeftSidebar()"
      />

      <IconButton
        tooltip="Go backward"
        icon="mdi-arrow-left"
        class="max-[400px]:hidden"
        :disabled="pages.react.pageId === pages.path.first"
        @click="pages.goBackward()"
      />

      <IconButton
        tooltip="Go forward"
        icon="mdi-arrow-right"
        class="max-[400px]:hidden"
        :disabled="pages.react.pageId === pages.path.last"
        @click="pages.goForward()"
      />

      <PagePath />

      <NotificationsBtn />

      <!-- Little room: the account menu has the theme, the path gets the space -->
      <ThemeToggle class="max-[600px]:hidden!" />

      <AccountPopup />

      <IconButton
        tooltip="Properties"
        icon="mdi-page-layout-sidebar-right"
        :active="uiStore().rightSidebarExpanded"
        @click="uiStore().toggleRightSidebar()"
      />
    </div>
  </header>
</template>

<script setup lang="ts">
import { uiStore } from 'src/core/stores';
import { usePages } from 'src/features/pages/use-pages';
import ThemeToggle from 'src/shared/components/ThemeToggle.vue';
import IconButton from 'src/shared/ui/button/IconButton.vue';

import NotificationsBtn from '../notifications/ui/NotificationsBtn.vue';
import AccountPopup from './AccountPopup.vue';
import PagePath from './PagePath.vue';

const pages = usePages();
</script>

<style scoped>
.top-bar {
  background-color: var(--background);
  color: var(--foreground);
  border-bottom: 1px solid var(--border);
}

.bar {
  display: flex;
  align-items: center;
  gap: 2px;
  height: 44px;
  padding: 0 8px;
}
</style>
