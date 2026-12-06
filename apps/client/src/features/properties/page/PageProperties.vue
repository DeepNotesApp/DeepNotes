<template>
  <div>
    <PanelSection title="Title">
      <TextField
        label="Relative title"
        dense
        :model-value="pageRelativeTitles()(page.id).get().text"
        @update:model-value="
          pageRelativeTitles()(page.id).set(String($event ?? ''))
        "
        :disable="pageRelativeTitles()(page.id).get().status !== 'success'"
        :readonly="page.readOnly"
        :maxlength="maxPageTitleLength"
        title="Title displayed in the page path"
      />

      <TextField
        label="Absolute title"
        dense
        :model-value="pageAbsoluteTitles()(page.id).get().text"
        @update:model-value="
          pageAbsoluteTitles()(page.id).set(String($event ?? ''))
        "
        :disable="pageAbsoluteTitles()(page.id).get().status !== 'success'"
        :readonly="page.readOnly"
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
        v-if="pages.favorites.includes(page.id)"
        label="Remove from favorites"
        icon="mdi-star"
        color="primary"
        :disable="page.readOnly"
        @click="removeFavoritePages([page.id])"
      />
      <DeepBtn
        v-else
        label="Add to favorites"
        icon="mdi-star"
        color="primary"
        :disable="page.readOnly"
        @click="addFavoritePages([page.id])"
      />

      <DeepBtn
        label="Move page"
        icon="mdi-file-move"
        color="primary"
        :disable="page.readOnly || page.groupId == null"
        title="Move page to another group or set as group's main page"
        @click="_movePage"
      />

      <DeepBtn
        label="Group settings"
        icon="mdi-account-cog"
        color="primary"
        :disable="page.groupId == null"
        @click="_openGroupSettings"
      />
    </PanelSection>

    <PageSelection />

    <VersionHistory
      v-if="page.groupId != null"
      :group-id="page.groupId"
    />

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
        :disable="page.readOnly"
        @click="_deletePage"
      />
    </PanelSection>
  </div>
</template>

<script setup lang="ts">
import { maxPageTitleLength } from '@deeplib/misc';
import { setClipboardText } from '@stdlib/misc';
import { pageAbsoluteTitles } from 'src/core/computed/graph';
import { pageRelativeTitles } from 'src/core/computed/graph';
import type { Page } from 'src/features/canvas/page';
import GroupSettingsDialog from 'src/features/groups/settings/GroupSettingsDialog.vue';
import { addFavoritePages } from 'src/features/pages/api/add-favorite-pages';
import { deletePage } from 'src/features/pages/api/deletion/delete';
import { deletePagePermanently } from 'src/features/pages/api/deletion/delete-permanently';
import { movePage } from 'src/features/pages/api/move';
import { removeFavoritePages } from 'src/features/pages/api/remove-favorite-pages';
import { usePages } from 'src/features/pages/use-pages';
import PanelSection from 'src/features/properties/PanelSection.vue';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import DeletionDialog from 'src/shared/components/DeletionDialog.vue';
import TextField from 'src/shared/components/TextField.vue';
import { $quasar } from 'src/shared/utils/helpers';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { asyncDialog, handleError } from 'src/shared/utils/misc';
import type { Ref } from 'vue';

import MovePageDialog from '../../pages/ui/MovePageDialog.vue';
import PageBacklinks from './PageBacklinks.vue';
import PageSelection from './PageSelection.vue';
import VersionHistory from './VersionHistory.vue';

const pages = usePages();

const page = injectStrict<Ref<Page>>('page');

function _openGroupSettings() {
  const groupId = page.value.groupId;

  if (groupId == null) {
    return;
  }

  $quasar().dialog({
    component: GroupSettingsDialog,

    componentProps: { groupId },
  });
}

async function _movePage() {
  const groupId = page.value.groupId;

  if (groupId == null) {
    return;
  }

  try {
    const movePageParams: Parameters<typeof movePage>[0] = await asyncDialog({
      component: MovePageDialog,

      componentProps: { groupId },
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
