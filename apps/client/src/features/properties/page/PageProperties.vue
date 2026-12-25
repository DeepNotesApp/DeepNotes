<template>
  <div>
    <PanelSection title="Title">
      <TextField
        label="Relative title"
        :model-value="pageRelativeTitles()(page.id).get().text"
        @update:model-value="
          pageRelativeTitles()(page.id).set(String($event ?? ''))
        "
        :disabled="pageRelativeTitles()(page.id).get().status !== 'success'"
        :readonly="page.readOnly"
        :maxlength="maxPageTitleLength"
        title="Title displayed in the page path"
      />

      <TextField
        label="Absolute title"
        :model-value="pageAbsoluteTitles()(page.id).get().text"
        @update:model-value="
          pageAbsoluteTitles()(page.id).set(String($event ?? ''))
        "
        :disabled="pageAbsoluteTitles()(page.id).get().status !== 'success'"
        :readonly="page.readOnly"
        :maxlength="maxPageTitleLength"
        title="Title displayed outside the page path"
      />
    </PanelSection>

    <PanelSection title="Page">
      <PanelButton
        icon="mdi-content-copy"
        @click="
          async () => {
            await setClipboardText(`https://deepnotes.app/pages/${page.id}`);

            showToast({
              message: 'Copied to clipboard.',
              type: 'positive',
            });
          }
        "
      >
        Copy link
      </PanelButton>

      <PanelButton
        icon="mdi-star"
        v-if="pages.favorites.includes(page.id)"
        :disabled="page.readOnly"
        @click="removeFavoritePages([page.id])"
      >
        Remove from favorites
      </PanelButton>
      <PanelButton
        icon="mdi-star"
        v-else
        :disabled="page.readOnly"
        @click="addFavoritePages([page.id])"
      >
        Add to favorites
      </PanelButton>

      <PanelButton
        icon="mdi-file-move"
        :disabled="page.readOnly || page.groupId == null"
        title="Move page to another group or set as group's main page"
        @click="_movePage"
      >
        Move page
      </PanelButton>

      <PanelButton
        icon="mdi-account-cog"
        :disabled="page.groupId == null"
        @click="_openGroupSettings"
      >
        Group settings
      </PanelButton>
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
        :model-value="page.id"
        copyable
        readonly
      />

      <PanelButton
        icon="mdi-trash-can"
        danger
        :disabled="page.readOnly"
        @click="_deletePage"
      >
        Delete page
      </PanelButton>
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
import { askDialog, openDialog } from 'src/shared/ui/dialog';
import DeletionDialog from 'src/shared/ui/dialog/DeletionDialog.vue';
import TextField from 'src/shared/ui/form/TextField.vue';
import { showToast } from 'src/shared/ui/toast';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { handleError } from 'src/shared/utils/misc';
import type { Ref } from 'vue';

import MovePageDialog from '../../pages/ui/MovePageDialog.vue';
import PanelButton from '../PanelButton.vue';
import PanelSection from '../PanelSection.vue';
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

  openDialog(GroupSettingsDialog, { groupId });
}

async function _movePage() {
  const groupId = page.value.groupId;

  if (groupId == null) {
    return;
  }

  try {
    const movePageParams: Parameters<typeof movePage>[0] = await askDialog(
      MovePageDialog,
      { groupId },
    );

    await movePage({
      ...movePageParams,

      pageId: page.value.id,
    });

    showToast({
      message: 'Page moved successfully.',
      type: 'positive',
    });
  } catch (error) {
    handleError(error);
  }
}

async function _deletePage() {
  try {
    const { deletePermanently } = await askDialog<{
      deletePermanently: boolean;
    }>(DeletionDialog, {
      subject: 'page',
    });

    if (deletePermanently) {
      await deletePagePermanently(page.value.id);
    } else {
      await deletePage(page.value.id);
    }

    showToast({
      message: 'Page deleted successfully.',
      type: 'positive',
    });
  } catch (error) {
    handleError(error);
  }
}
</script>
