<template>
  <Menu
    :align="align"
    @update:open="(open) => open && beforeShow()"
  >
    <template #trigger>
      <DeepBtn
        icon="mdi-dots-horizontal"
        dense
        flat
        class="page-options size-6 min-h-0 p-0"
        aria-label="Page options"
        @click.stop
      />
    </template>

    <ListItem
      v-if="pages.recents.includes(pageId)"
      clickable
      @click="removeRecentPages(pages, [pageId])"
    >
      <ListItemSection avatar>
        <AppIcon name="mdi-trash-can" />
      </ListItemSection>

      <ListItemSection>
        <ListItemLabel>Remove from recent pages</ListItemLabel>
      </ListItemSection>
    </ListItem>

    <ListItem
      v-if="pageFavorited"
      clickable
      @click="removeFavoritePages([pageId])"
    >
      <ListItemSection avatar>
        <AppIcon name="mdi-star" />
      </ListItemSection>

      <ListItemSection>
        <ListItemLabel>Remove from favorite pages</ListItemLabel>
      </ListItemSection>
    </ListItem>
    <ListItem
      v-else
      clickable
      @click="addFavoritePages([pageId])"
    >
      <ListItemSection avatar>
        <AppIcon name="mdi-star" />
      </ListItemSection>

      <ListItemSection>
        <ListItemLabel>Add to favorite pages</ListItemLabel>
      </ListItemSection>
    </ListItem>

    <ListItem
      v-if="pageSelected"
      clickable
      @click="deselectPage"
    >
      <ListItemSection avatar>
        <AppIcon name="mdi-selection-multiple" />
      </ListItemSection>

      <ListItemSection>
        <ListItemLabel>Remove from selected pages</ListItemLabel>
      </ListItemSection>
    </ListItem>
    <ListItem
      v-else
      clickable
      @click="selectPage"
    >
      <ListItemSection avatar>
        <AppIcon name="mdi-selection-multiple" />
      </ListItemSection>

      <ListItemSection>
        <ListItemLabel>Add to selected pages</ListItemLabel>
      </ListItemSection>
    </ListItem>

    <slot></slot>
  </Menu>
</template>

<script setup lang="ts">
import { addFavoritePages } from 'src/features/pages/api/add-favorite-pages';
import { removeFavoritePages } from 'src/features/pages/api/remove-favorite-pages';
import { removeRecentPages } from 'src/features/pages/api/remove-recent-pages';
import { usePages } from 'src/features/pages/use-pages';
import AppIcon from 'src/shared/components/AppIcon.vue';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import ListItem from 'src/shared/components/list/ListItem.vue';
import ListItemLabel from 'src/shared/components/list/ListItemLabel.vue';
import ListItemSection from 'src/shared/components/list/ListItemSection.vue';
import { Menu } from 'src/shared/ui/menu';
import { showToast } from 'src/shared/ui/toast';
import { pageSelectionStore } from 'src/stores/page-selection';
import { ref } from 'vue';

const pages = usePages();

const props = withDefaults(
  defineProps<{ pageId: string; align?: 'start' | 'end' }>(),
  { align: 'start' },
);

const pageFavorited = ref(false);
const pageSelected = ref(false);

function beforeShow() {
  pageFavorited.value = pages.favorites.includes(props.pageId);
  pageSelected.value = pageSelectionStore().selectedPages.has(props.pageId);
}

function selectPage() {
  pageSelectionStore().selectedPages.add(props.pageId);

  showToast({
    message: 'Page added to selection.',
    type: 'positive',
    timeout: 1000,
  });
}

function deselectPage() {
  pageSelectionStore().selectedPages.delete(props.pageId);

  showToast({
    message: 'Page removed from selection.',
    type: 'negative',
    timeout: 1000,
  });
}
</script>
