<template>
  <DeepBtn
    icon="mdi-dots-horizontal"
    dense
    flat
    class="page-options"
    style="min-width: 0; min-height: 0; width: 24px; height: 24px; padding: 0"
    @click.stop
  >
    <q-menu
      v-bind="menuProps"
      auto-close
      @before-show="beforeShow"
    >
      <div>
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
      </div>
    </q-menu>
  </DeepBtn>
</template>

<script setup lang="ts">
import type { QMenuProps } from 'quasar';
import { addFavoritePages } from 'src/features/pages/api/add-favorite-pages';
import { removeFavoritePages } from 'src/features/pages/api/remove-favorite-pages';
import { removeRecentPages } from 'src/features/pages/api/remove-recent-pages';
import { usePages } from 'src/features/pages/use-pages';
import AppIcon from 'src/shared/components/AppIcon.vue';
import type { DeepBtnProps } from 'src/shared/components/DeepBtn.vue';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import ListItem from 'src/shared/components/list/ListItem.vue';
import ListItemLabel from 'src/shared/components/list/ListItemLabel.vue';
import ListItemSection from 'src/shared/components/list/ListItemSection.vue';
import { $quasar } from 'src/shared/utils/helpers';
import { pageSelectionStore } from 'src/stores/page-selection';
import { ref } from 'vue';

const pages = usePages();

interface Props extends /* @vue-ignore */ DeepBtnProps {
  pageId: string;

  menuProps?: QMenuProps;
}

const props = defineProps<Props>();

const pageFavorited = ref(false);
const pageSelected = ref(false);

function beforeShow() {
  pageFavorited.value = pages.favorites.includes(props.pageId);
  pageSelected.value = pageSelectionStore().selectedPages.has(props.pageId);
}

function selectPage() {
  pageSelectionStore().selectedPages.add(props.pageId);

  $quasar().notify({
    message: 'Page added to selection.',
    color: 'positive',
    timeout: 1000,
  });
}

function deselectPage() {
  pageSelectionStore().selectedPages.delete(props.pageId);

  $quasar().notify({
    message: 'Page removed from selection.',
    color: 'negative',
    timeout: 1000,
  });
}
</script>
