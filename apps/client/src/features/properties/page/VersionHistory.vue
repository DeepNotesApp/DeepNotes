<template>
  <PanelSection title="Version history">
    <div
      v-if="needsPro"
      class="text-sm text-muted-foreground"
    >
      Pro keeps earlier versions of your pages, so you can go back to them.
      <a
        href="/pricing"
        target="_blank"
        class="underline underline-offset-2"
        >See plans</a
      >
    </div>

    <template v-else>
      <Checklist
        class="h-45 overflow-y-auto rounded-md border border-border p-1"
        :item-ids="snapshotInfos.map((snapshotInfo) => snapshotInfo.id)"
        :selected-item-ids="baseSelectedSnapshotIds"
        @select="(snapshotId) => baseSelectedSnapshotIds.add(snapshotId)"
        @unselect="(snapshotId) => baseSelectedSnapshotIds.delete(snapshotId)"
      >
        <template #empty>
          <ListItem class="text-muted-foreground">
            <ListItemSection>
              <ListItemLabel>No versions available</ListItemLabel>
            </ListItemSection>
          </ListItem>
        </template>

        <template #item="{ itemIndex: snapshotIndex }">
          <template
            v-for="snapshotInfo in [snapshotInfos[snapshotIndex]]"
            :key="snapshotInfo.id"
          >
            <ListItemSection>
              <ListItemLabel>{{
                Intl.DateTimeFormat('en', {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                }).format(snapshotInfo.creationDate)
              }}</ListItemLabel>

              <ListItemLabel
                caption
                class="flex gap-5"
              >
                <div class="flex-1">
                  {{
                    groupMemberNames()(
                      `${groupId}:${snapshotInfo.authorId}`,
                    ).get().text
                  }}
                </div>

                <div>{{ capitalize(snapshotInfo.type) }}</div>
              </ListItemLabel>
            </ListItemSection>
          </template>
        </template>
      </Checklist>

      <PanelButton
        icon="mdi-restore"
        :disabled="page.readOnly || finalSelectedSnapshotIds.length !== 1"
        title="Replace the page with the selected version (the current one is saved first)"
        @click="() => restoreSnapshot(finalSelectedSnapshotIds[0])"
      >
        Restore selected version
      </PanelButton>

      <PanelButton
        icon="mdi-trash-can"
        danger
        :disabled="page.readOnly || finalSelectedSnapshotIds.length === 0"
        title="Delete the selected versions"
        @click="deleteSelectedSnapshots"
      >
        {{
          `Delete selected version${pluralS(finalSelectedSnapshotIds.length)}`
        }}
      </PanelButton>

      <PanelButton
        icon="mdi-content-save"
        :disabled="page.readOnly"
        title="Save a copy of the page as it is now"
        @click="saveCurrentSnapshot"
      >
        Save current version
      </PanelButton>
    </template>
  </PanelSection>
</template>

<script setup lang="ts">
import type { PageSnapshotInfo } from '@deeplib/misc';
import { pluralS } from '@stdlib/misc';
import { capitalize } from 'lodash';
import { groupMemberNames } from 'src/core/computed/graph';
import { authStore } from 'src/core/stores';
import type { Page } from 'src/features/canvas/page';
import { deletePageSnapshot } from 'src/features/pages/api/snapshots/delete';
import { restorePageSnapshot } from 'src/features/pages/api/snapshots/restore';
import { savePageSnapshot } from 'src/features/pages/api/snapshots/save';
import { confirmDialog } from 'src/shared/ui/dialog';
import Checklist from 'src/shared/ui/list/Checklist.vue';
import ListItem from 'src/shared/ui/list/ListItem.vue';
import ListItemLabel from 'src/shared/ui/list/ListItemLabel.vue';
import ListItemSection from 'src/shared/ui/list/ListItemSection.vue';
import { showToast } from 'src/shared/ui/toast';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { handleError } from 'src/shared/utils/misc';
import type { Ref } from 'vue';
import { computed, ref } from 'vue';

import PanelButton from '../PanelButton.vue';
import PanelSection from '../PanelSection.vue';

const props = defineProps<{ groupId: string }>();

const page = injectStrict<Ref<Page>>('page');

const snapshotInfos = computed(
  (): PageSnapshotInfo[] =>
    page.value.realtimeCtx.hget('page-snapshots', page.value.id, 'infos') ?? [],
);

// Versions kept from an earlier subscription stay listed
const needsPro = computed(
  () =>
    snapshotInfos.value.length === 0 &&
    page.value.realtimeCtx.hget('user', authStore().userId, 'plan') === 'basic',
);

const baseSelectedSnapshotIds = ref(new Set<string>());

const finalSelectedSnapshotIds = computed(() =>
  snapshotInfos.value
    .filter((snapshotInfo) =>
      baseSelectedSnapshotIds.value.has(snapshotInfo.id),
    )
    .map((snapshotInfo) => snapshotInfo.id),
);

async function restoreSnapshot(snapshotId: string) {
  try {
    await confirmDialog({
      title: 'Restore version',
      message: 'Are you sure you want to restore this version?',
      confirm: 'Restore',
    });

    await restorePageSnapshot({
      pageId: page.value.id,
      snapshotId,
      groupId: props.groupId,
      doc: page.value.collab.doc,
    });

    showToast({
      message: 'Version restored successfully.',
      type: 'positive',
    });
  } catch (error) {
    handleError(error);
  }
}

async function saveCurrentSnapshot() {
  try {
    await savePageSnapshot({
      pageId: page.value.id,
      groupId: props.groupId,
      doc: page.value.collab.doc,
    });

    showToast({
      message: 'Version saved successfully.',
      type: 'positive',
    });
  } catch (error) {
    handleError(error);
  }
}

async function deleteSelectedSnapshots() {
  try {
    const multiple = finalSelectedSnapshotIds.value.length > 1;

    await confirmDialog({
      title: `Delete page version${multiple ? 's' : ''}`,
      message: `Are you sure you want to delete the selected page version${
        multiple ? 's' : ''
      }?`,
      confirm: 'Delete',
      danger: true,
    });

    for (const selectedSnapshotId of finalSelectedSnapshotIds.value) {
      await deletePageSnapshot(page.value.id, selectedSnapshotId);
    }

    showToast({
      message: `Page version${multiple ? 's' : ''} deleted successfully.`,
      type: 'positive',
    });
  } catch (error) {
    handleError(error);
  }
}
</script>
