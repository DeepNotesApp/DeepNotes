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
      <q-list>
        <q-item
          v-if="pages.react.recentPageIds.includes(pageId)"
          clickable
          v-ripple
          @click="removeRecentPages(pages, [pageId])"
        >
          <q-item-section avatar>
            <q-icon name="mdi-trash-can" />
          </q-item-section>

          <q-item-section>
            <q-item-label>Remove from recent pages</q-item-label>
          </q-item-section>
        </q-item>

        <q-item
          v-if="pageFavorited"
          clickable
          v-ripple
          @click="removeFavoritePages([pageId])"
        >
          <q-item-section avatar>
            <q-icon name="mdi-star" />
          </q-item-section>

          <q-item-section>
            <q-item-label>Remove from favorite pages</q-item-label>
          </q-item-section>
        </q-item>
        <q-item
          v-else
          clickable
          v-ripple
          @click="addFavoritePages([pageId])"
        >
          <q-item-section avatar>
            <q-icon name="mdi-star" />
          </q-item-section>

          <q-item-section>
            <q-item-label>Add to favorite pages</q-item-label>
          </q-item-section>
        </q-item>

        <q-item
          v-if="pageSelected"
          clickable
          v-ripple
          @click="deselectPage"
        >
          <q-item-section avatar>
            <q-icon name="mdi-selection-multiple" />
          </q-item-section>

          <q-item-section>
            <q-item-label>Remove from selected pages</q-item-label>
          </q-item-section>
        </q-item>
        <q-item
          v-else
          clickable
          v-ripple
          @click="selectPage"
        >
          <q-item-section avatar>
            <q-icon name="mdi-selection-multiple" />
          </q-item-section>

          <q-item-section>
            <q-item-label>Add to selected pages</q-item-label>
          </q-item-section>
        </q-item>

        <slot></slot>
      </q-list>
    </q-menu>
  </DeepBtn>
</template>

<script setup lang="ts">
import type { QMenuProps } from 'quasar';
import { $quasar } from 'src/core/helpers';
import { addFavoritePages } from 'src/features/account/api/add-favorite-pages';
import { removeFavoritePages } from 'src/features/account/api/remove-favorite-pages';
import { removeRecentPages } from 'src/features/account/api/remove-recent-pages';
import { usePages } from 'src/features/pages/use-pages';
import type { DeepBtnProps } from 'src/shared/components/DeepBtn.vue';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import { pageSelectionStore } from 'src/stores/page-selection';
import { ref } from 'vue';

const pages = usePages();

// eslint-disable-next-line @typescript-eslint/no-empty-interface
interface Props extends /* @vue-ignore */ DeepBtnProps {
  pageId: string;

  menuProps?: QMenuProps;
}

const props = defineProps<Props>();

const pageFavorited = ref(false);
const pageSelected = ref(false);

function beforeShow() {
  pageFavorited.value = pages.react.favoritePageIds.includes(props.pageId);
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
