<template>
  <q-drawer
    :model-value="uiStore().leftSidebarExpanded"
    side="left"
    no-swipe-open
    no-swipe-close
    no-swipe-backdrop
    :behavior="isNarrow ? 'mobile' : 'desktop'"
    @update:model-value="uiStore().leftSidebarExpanded = $event"
    :width="uiStore().leftSidebarWidth"
  >
    <div class="sidebar">
      <div
        class="resize-handle"
        @pointerdown="resizeLeftSidebar"
        @dblclick="() => uiStore().resetLeftSidebarWidth()"
      ></div>

      <header class="brand">
        <a
          class="home-link"
          :href="multiModePath('/')"
        >
          <BrandLogo :size="22" />

          DeepNotes
        </a>
      </header>

      <div class="sections">
        <FavoritePages />

        <RecentPages />

        <SelectedPages />
      </div>

      <footer class="footer">
        <ListItem
          clickable
          :disable="!uiStore().loggedIn"
          @click="openDialog(PagesSettingsDialog)"
        >
          <ListItemSection avatar>
            <AppIcon name="mdi-cog" />
          </ListItemSection>

          <ListItemSection>Groups and invitations</ListItemSection>
        </ListItem>
      </footer>
    </div>
  </q-drawer>
</template>

<script setup lang="ts">
import { listenPointerEvents } from '@stdlib/misc';
import { uiStore } from 'src/core/stores';
import PagesSettingsDialog from 'src/features/groups/my-groups/PagesSettingsDialog.vue';
import AppIcon from 'src/shared/components/AppIcon.vue';
import BrandLogo from 'src/shared/components/BrandLogo.vue';
import ListItem from 'src/shared/components/list/ListItem.vue';
import ListItemSection from 'src/shared/components/list/ListItemSection.vue';
import { openDialog } from 'src/shared/ui/dialog';
import { useIsNarrow } from 'src/shared/utils/breakpoints';
import { multiModePath } from 'src/shared/utils/misc';

import FavoritePages from './FavoritePages.vue';
import RecentPages from './RecentPages.vue';
import SelectedPages from './SelectedPages.vue';

const isNarrow = useIsNarrow();

function resizeLeftSidebar(event: PointerEvent) {
  listenPointerEvents(event, {
    move(event) {
      uiStore().leftSidebarWidth = event.clientX;
    },
  });
}
</script>

<style scoped>
.sidebar {
  border-right: 1px solid var(--sidebar-border);
  background-color: var(--sidebar);
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
}

.brand {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 44px;
  padding: 0 8px 0 12px;
}

.home-link {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--foreground);
  font-weight: 600;
}

.sections {
  flex: 1;
  overflow-x: hidden;
  overflow-y: auto;
  padding-top: 4px;
}

.footer {
  padding: 8px;
  border-top: 1px solid var(--sidebar-border);
}

.resize-handle {
  position: absolute;
  top: 0;
  bottom: 0;
  right: -3px;
  width: 6px;
  cursor: ew-resize;
  z-index: 1;
}
.resize-handle:hover {
  background: var(--hover-strong);
}
</style>
