<template>
  <Drawer
    v-model:open="uiStore().rightSidebarExpanded"
    side="right"
    :width="300"
    :narrow="isNarrow"
  >
    <RightSidebarContent
      v-if="pages.page != null"
      :page="pages.page"
    />
  </Drawer>
</template>

<script setup lang="ts">
import { uiStore } from 'src/core/stores';
import { usePages } from 'src/features/pages/use-pages';
import { Drawer } from 'src/shared/ui/drawer';
import { useIsNarrow } from 'src/shared/utils/breakpoints';

import RightSidebarContent from './RightSidebarContent.vue';

const isNarrow = useIsNarrow();

const pages = usePages();
</script>
