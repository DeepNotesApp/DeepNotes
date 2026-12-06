<template>
  <div>
    <PanelSection title="Title">
      <TextField
        label="Relative title"
        dense
        :model-value="pageRelativeTitles()(page.id).get().text"
        @update:model-value="pageRelativeTitles()(page.id).set($event as any)"
        :disable="pageRelativeTitles()(page.id).get().status !== 'success'"
        :readonly="page.react.readOnly"
        :maxlength="maxPageTitleLength"
        title="Title displayed in the page path"
      />

      <TextField
        label="Absolute title"
        dense
        :model-value="pageAbsoluteTitles()(page.id).get().text"
        @update:model-value="pageAbsoluteTitles()(page.id).set($event as any)"
        :disable="pageAbsoluteTitles()(page.id).get().status !== 'success'"
        :readonly="page.react.readOnly"
        :maxlength="maxPageTitleLength"
        title="Title displayed outside the page path"
      />
    </PanelSection>

    <PanelSection title="Page">
      <DeepBtn
        label="Copy link"
        icon="mdi-content-copy"
        color="primary"
        @click="
          async () => {
            await setClipboardText(`https://deepnotes.app/pages/${page.id}`);

            $q.notify({
              message: 'Copied to clipboard.',
              type: 'positive',
            });
          }
        "
      />

      <DeepBtn
        v-if="pages.react.favoritePageIds.includes(page.id)"
        label="Remove from favorites"
        icon="mdi-star"
        color="primary"
        :disable="page.react.readOnly"
        @click="removeFavoritePages([page.id])"
      />
      <DeepBtn
        v-else
        label="Add to favorites"
        icon="mdi-star"
        color="primary"
        :disable="page.react.readOnly"
        @click="addFavoritePages([page.id])"
      />

      <DeepBtn
        label="Move page"
        icon="mdi-file-move"
        color="primary"
        :disable="page.react.readOnly"
        title="Move page to another group or set as group's main page"
        @click="_movePage"
      />

      <DeepBtn
        label="Group settings"
        icon="mdi-account-cog"
        color="primary"
        @click="
          $q.dialog({
            component: GroupSettingsDialog,

            componentProps: {
              groupId: page.react.groupId,
            },
          })
        "
      />
    </PanelSection>

    <PageSelection />

    <VersionHistory />

    <PageBacklinks />

    <PanelSection>
      <TextField
        label="Page ID"
        dense
        :model-value="page.id"
        copy-btn
        readonly
      />

      <DeepBtn
        label="Delete page"
        icon="mdi-trash-can"
        color="negative"
        :disable="page.react.readOnly"
        @click="_deletePage"
      />
    </PanelSection>
  </div>
</template>

<script setup lang="ts">
import { maxPageTitleLength } from '@deeplib/misc';
import { setClipboardText } from '@stdlib/misc';
import { deletePage } from 'src/code/areas/api-interface/pages/deletion/delete';
import { deletePagePermanently } from 'src/code/areas/api-interface/pages/deletion/delete-permanently';
import { movePage } from 'src/code/areas/api-interface/pages/move';
import { addFavoritePages } from 'src/code/areas/api-interface/users/add-favorite-pages';
import { removeFavoritePages } from 'src/code/areas/api-interface/users/remove-favorite-pages';
import { $quasar } from 'src/code/helpers';
import { pageAbsoluteTitles } from 'src/code/pages/computed/graph';
import { pageRelativeTitles } from 'src/code/pages/computed/graph';
import type { Page } from 'src/code/pages/page/page';
import { usePages } from 'src/code/pages/use-pages';
import { asyncDialog, handleError } from 'src/code/utils/misc';
import DeletionDialog from 'src/components/DeletionDialog.vue';
import type { Ref } from 'vue';
import { inject } from 'vue';

import PanelSection from '../PanelSection.vue';
import GroupSettingsDialog from './GroupSettingsDialog/GroupSettingsDialog.vue';
import MovePageDialog from './MovePageDialog.vue';
import PageBacklinks from './PageBacklinks.vue';
import PageSelection from './PageSelection.vue';
import VersionHistory from './VersionHistory.vue';

const pages = usePages();

const page = inject<Ref<Page>>('page')!;

async function _movePage() {
  try {
    const movePageParams: Parameters<typeof movePage>[0] = await asyncDialog({
      component: MovePageDialog,

      componentProps: {
        groupId: page.value.react.groupId,
      },
    });

    await movePage({
      ...movePageParams,

      pageId: page.value.id,
    });

    $quasar().notify({
      message: 'Page moved successfully.',
      color: 'positive',
    });
  } catch (error) {
    handleError(error);
  }
}

async function _deletePage() {
  try {
    const { deletePermanently } = await asyncDialog({
      component: DeletionDialog,
      componentProps: { subject: 'page' },
    });

    if (deletePermanently) {
      await deletePagePermanently(page.value.id);
    } else {
      await deletePage(page.value.id);
    }

    $quasar().notify({
      message: 'Page deleted successfully.',
      color: 'positive',
    });
  } catch (error: any) {
    handleError(error);
  }
}
</script>
