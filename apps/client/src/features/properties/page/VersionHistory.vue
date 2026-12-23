<template>
  <PanelSection title="Version history">
    <div
      v-if="needsPro"
      class="text-[0.8125rem] leading-snug text-muted-foreground"
    >
      Pro keeps earlier versions of your pages, so you can go back to them.
      <a
        :href="multiModePath('/pricing')"
        target="_blank"
        class="underline underline-offset-2"
        >See plans</a
      >
    </div>

    <template v-else>
      <Checklist
        style="
          border: 1px solid var(--border);
          border-radius: var(--radius);
          height: 180px;
          overflow: auto;
        "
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
                class="flex flex-nowrap!"
              >
                <div class="flex-1">
                  {{
                    groupMemberNames()(
                      `${groupId}:${snapshotInfo.authorId}`,
                    ).get().text
                  }}
                </div>

                <Gap class="w-5" />

                <div>{{ capitalize(snapshotInfo.type) }}</div>
              </ListItemLabel>
            </ListItemSection>
          </template>
        </template>
      </Checklist>

      <DeepBtn
        label="Restore selected version"
        icon="mdi-restore"
        color="secondary"
        :disable="page.readOnly || finalSelectedSnapshotIds.length !== 1"
        title="Replace the page with the selected version (the current one is saved first)"
        @click="() => restoreSnapshot(finalSelectedSnapshotIds[0])"
      />

      <DeepBtn
        :label="`Delete selected version${pluralS(
          finalSelectedSnapshotIds.length,
        )}`"
        icon="mdi-trash-can"
        color="negative"
        :disable="page.readOnly || finalSelectedSnapshotIds.length === 0"
        title="Delete the selected versions"
        @click="deleteSelectedSnapshots"
      />

      <DeepBtn
        label="Save current version"
        icon="mdi-content-save"
        color="secondary"
        :disable="page.readOnly"
        title="Save a copy of the page as it is now"
        @click="saveCurrentSnapshot"
      />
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
import PanelSection from 'src/features/properties/PanelSection.vue';
import Checklist from 'src/shared/components/Checklist.vue';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import Gap from 'src/shared/components/Gap.vue';
import ListItem from 'src/shared/components/list/ListItem.vue';
import ListItemLabel from 'src/shared/components/list/ListItemLabel.vue';
import ListItemSection from 'src/shared/components/list/ListItemSection.vue';
import { $quasar } from 'src/shared/utils/helpers';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { asyncDialog, handleError, multiModePath } from 'src/shared/utils/misc';
import type { Ref } from 'vue';
import { computed, ref } from 'vue';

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
    await asyncDialog({
      title: 'Restore version',
      message: 'Are you sure you want to restore this version?',

      focus: 'cancel',

      cancel: { label: 'No', flat: true, color: 'primary' },
      ok: { label: 'Yes', flat: true, color: 'negative' },
    });

    await restorePageSnapshot({
      pageId: page.value.id,
      snapshotId,
      groupId: props.groupId,
      doc: page.value.collab.doc,
    });

    $quasar().notify({
      message: 'Version restored successfully.',
      color: 'positive',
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

    $quasar().notify({
      message: 'Version saved successfully.',
      color: 'positive',
    });
  } catch (error) {
    handleError(error);
  }
}

async function deleteSelectedSnapshots() {
  try {
    const multiple = finalSelectedSnapshotIds.value.length > 1;

    await asyncDialog({
      title: `Delete page version${multiple ? 's' : ''}`,
      message: `Are you sure you want to delete the selected page version${
        multiple ? 's' : ''
      }?`,

      style: {
        maxWidth: '300px',
      },

      focus: 'cancel',

      cancel: { label: 'No', flat: true, color: 'primary' },
      ok: { label: 'Yes', flat: true, color: 'negative' },
    });

    for (const selectedSnapshotId of finalSelectedSnapshotIds.value) {
      await deletePageSnapshot(page.value.id, selectedSnapshotId);
    }

    $quasar().notify({
      message: `Page version${multiple ? 's' : ''} deleted successfully.`,
      color: 'positive',
    });
  } catch (error) {
    handleError(error);
  }
}
</script>

<style scoped lang="scss">
.delete-btn {
  position: absolute;

  top: 4px;
  right: 10px;

  opacity: 0;
  transition: opacity 0.2s;

  min-width: 24px;
  min-height: 24px;
  width: 24px;
  height: 24px;
}
</style>
