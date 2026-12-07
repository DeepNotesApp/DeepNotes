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
    <RightSidebarContent
      v-if="pages.page != null"
      :page="pages.page"
    />
  </q-drawer>
</template>

<script setup lang="ts">
import { uiStore } from 'src/core/stores';
import { usePages } from 'src/features/pages/use-pages';

import RightSidebarContent from './RightSidebarContent.vue';

const pages = usePages();
</script>
