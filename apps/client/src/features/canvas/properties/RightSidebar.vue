<template>
  <q-drawer
    :model-value="uiStore().rightSidebarExpanded"
    side="right"
    no-swipe-open
    no-swipe-close
    no-swipe-backdrop
    :behavior="$q.screen.lt.md ? 'mobile' : 'desktop'"
    @update:model-value="uiStore().rightSidebarExpanded = $event"
    :width="300"
  >
    <div class="right-sidebar">
      <header class="title">
        <template v-if="page.activeElem.react.value?.type === 'note'">
          Note
        </template>
        <template v-else-if="page.activeElem.react.value?.type === 'arrow'">
          Arrow
        </template>
        <template v-else>Page</template>
      </header>

      <div class="content">
        <NoteProperties v-if="page.activeElem.react.value?.type === 'note'" />
        <ArrowProperties
          v-else-if="page.activeElem.react.value?.type === 'arrow'"
        />
        <PageProperties v-else />
      </div>
    </div>
  </q-drawer>
</template>

<script setup lang="ts">
import { uiStore } from 'src/core/stores';
import PageProperties from 'src/features/pages/properties/PageProperties.vue';
import { usePages } from 'src/features/pages/use-pages';
import { computed, provide } from 'vue';

import ArrowProperties from './ArrowProperties.vue';
import NoteProperties from './note/NoteProperties.vue';

const pages = usePages();

const page = computed(() => pages.react.page);

provide('page', page);
</script>

<style scoped lang="scss">
.right-sidebar {
  display: flex;
  flex-direction: column;
  height: 100%;
  border-left: 1px solid var(--sidebar-border);
  background-color: var(--sidebar);
}

.title {
  flex: none;
  display: flex;
  align-items: center;
  height: 44px;
  padding: 0 16px;
  font-weight: 600;
}

.content {
  flex: 1;
  overflow-y: auto;
}
</style>

<style lang="scss">
// Actions of the panel read as a quiet list: icon and label, a hover tint.
// One accent button per view ("Create new page") keeps the primary color.
.right-sidebar {
  .q-btn.bg-primary:not(.new-page-button),
  .q-btn.bg-secondary,
  .q-btn.bg-negative {
    width: 100%;
    min-height: 32px;
    padding: 0 8px;
    border: 0 !important;
    background-color: transparent !important;
    color: var(--foreground) !important;

    .q-btn__content {
      flex-wrap: nowrap;
      justify-content: flex-start;
    }
    .q-icon {
      margin-right: 8px;
      color: var(--muted-foreground);
    }

    &:hover {
      background-color: var(--hover) !important;
    }
  }

  .q-btn.bg-negative {
    color: var(--destructive) !important;

    .q-icon {
      color: inherit;
    }
  }
}
</style>
