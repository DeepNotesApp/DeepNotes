<template>
  <q-header class="top-bar">
    <div class="bar">
      <ToolbarBtn
        tooltip="Sidebar"
        icon="mdi-page-layout-sidebar-left"
        :active="uiStore().leftSidebarExpanded"
        @click="uiStore().toggleLeftSidebar()"
      />

      <ToolbarBtn
        tooltip="Go backward"
        icon="mdi-arrow-left"
        class="nav-btn"
        :disable="
          appRuntime.pages.react.pageId ===
          appRuntime.pages.react.pathPageIds[0]
        "
        @click="appRuntime.pages.goBackward()"
      />

      <ToolbarBtn
        tooltip="Go forward"
        icon="mdi-arrow-right"
        class="nav-btn"
        :disable="
          appRuntime.pages.react.pageId ===
          appRuntime.pages.react.pathPageIds.at(-1)
        "
        @click="appRuntime.pages.goForward()"
      />

      <PagePath />

      <NotificationsBtn />

      <!-- The saved choice is only known in the browser -->
      <q-no-ssr>
        <ThemeToggle class="theme-btn" />

        <template #placeholder>
          <div class="theme-btn"></div>
        </template>
      </q-no-ssr>

      <ToolbarBtn
        tooltip="Account"
        icon="mdi-account"
      >
        <AccountPopup />
      </ToolbarBtn>

      <ToolbarBtn
        tooltip="Properties"
        icon="mdi-page-layout-sidebar-right"
        :active="uiStore().rightSidebarExpanded"
        @click="uiStore().toggleRightSidebar()"
      />
    </div>
  </q-header>
</template>

<script setup lang="ts">
import { appRuntime } from 'src/code/app-runtime-state';
import ThemeToggle from 'src/components/ThemeToggle.vue';

import AccountPopup from './AccountPopup.vue';
import NotificationsBtn from './Notifications/NotificationsBtn.vue';
import PagePath from './PagePath.vue';
</script>

<style scoped>
.top-bar {
  background-color: var(--background);
  color: var(--foreground);
  border-bottom: 1px solid var(--border);
  transition:
    left 0.2s ease,
    right 0.2s ease;
}

.bar {
  display: flex;
  align-items: center;
  gap: 2px;
  height: 44px;
  padding: 0 8px;
}

.theme-btn:empty {
  width: 32px;
  height: 32px;
}

/* Little room: the account menu has the theme, the path gets the space */
@media (max-width: 600px) {
  .theme-btn {
    display: none;
  }
}
@media (max-width: 400px) {
  .nav-btn {
    display: none;
  }
}
</style>
