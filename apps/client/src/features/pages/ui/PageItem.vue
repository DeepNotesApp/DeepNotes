<template>
  <a
    :href="`https://deepnotes.app/pages/${pageId}`"
    @click.prevent.stop
  >
    <ListItem
      v-bind="$attrs"
      :data-page-id="pageId"
      clickable
      class="page-item"
      @click="
        pages.goToPage(pageId, {
          openInNewTab: isCtrlDown($event as MouseEvent),
        })
      "
    >
      <PageItemContent
        :icon="icon"
        :page-id="pageId"
        :prefer="prefer"
        :group-first="groupFirst"
      />

      <slot></slot>
    </ListItem>
  </a>
</template>

<script lang="ts">
export default {
  inheritAttrs: false,
};
</script>

<script setup lang="ts">
import PageItemContent from 'src/features/pages/ui/PageItemContent.vue';
import { usePages } from 'src/features/pages/use-pages';
import ListItem from 'src/shared/components/list/ListItem.vue';
import { isCtrlDown } from 'src/shared/utils/misc';

const pages = usePages();

defineProps<{
  icon: boolean;
  pageId: string;
  prefer: 'relative' | 'absolute';
  groupFirst?: boolean;
}>();
</script>

<style>
/* The row's options button shows on hover (or focus), unless the device has no hover */
.page-item .page-options {
  opacity: 0;
}
.page-item:hover .page-options,
.page-item:focus-within .page-options,
.page-item .page-options[aria-expanded='true'] {
  opacity: 1;
}
@media (hover: none) {
  .page-item .page-options {
    opacity: 1;
  }
}
</style>
