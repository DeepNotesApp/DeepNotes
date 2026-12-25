<template>
  <div class="right-sidebar">
    <header class="title">
      <template v-if="page.activeElem.value?.type === 'note'">Note</template>
      <template v-else-if="page.activeElem.value?.type === 'arrow'">
        Arrow
      </template>
      <template v-else>Page</template>
    </header>

    <div class="content">
      <NoteProperties v-if="page.activeElem.value?.type === 'note'" />
      <ArrowProperties v-else-if="page.activeElem.value?.type === 'arrow'" />
      <PageProperties v-else />
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Page } from 'src/features/canvas/page';
import PageProperties from 'src/features/properties/page/PageProperties.vue';
import { provide, toRef } from 'vue';

import ArrowProperties from './ArrowProperties.vue';
import NoteProperties from './note/NoteProperties.vue';

const props = defineProps<{ page: Page }>();

provide('page', toRef(props, 'page'));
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

<style>
/* Actions of the panel read as a quiet list: icon and label, a hover tint.
   One accent button per view ("Create new page") keeps the primary color. */
.right-sidebar
  [data-slot='button']:not(.new-page-button, .page-options, [data-flat]) {
  justify-content: flex-start;
  width: 100%;
  min-height: 32px;
  padding: 0 8px;
  border-color: transparent;
  background: transparent;
  color: var(--foreground);

  .app-icon {
    color: var(--muted-foreground);
  }

  &:hover {
    background: var(--hover);
  }

  &[data-color='negative'],
  &[data-color='negative'] .app-icon {
    color: var(--destructive);
  }
}
</style>
