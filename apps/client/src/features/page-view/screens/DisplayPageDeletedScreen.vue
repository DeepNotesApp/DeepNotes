<template>
  <ScreenMessage title="This page has been deleted">
    It will be permanently deleted
    <b class="text-destructive">{{ relativeTimeStr(relativeTime) }}</b
    >.

    <template
      v-if="canRestore"
      #actions
    >
      <Button @click="_restorePage"> Restore page </Button>

      <Button
        variant="destructive-outline"
        @click="deletePermanently"
      >
        Delete permanently
      </Button>
    </template>
  </ScreenMessage>
</template>

<script setup lang="ts">
import { rolesMap } from '@deeplib/misc';
import { relativeTimeStr } from '@stdlib/misc';
import { appRuntime } from 'src/core/app-runtime-state';
import { useRealtimeContext } from 'src/core/realtime/context';
import { authStore } from 'src/core/stores';
import type { Page } from 'src/features/canvas/page';
import { deletePagePermanently } from 'src/features/pages/api/deletion/delete-permanently';
import { restorePageDeletion } from 'src/features/pages/api/deletion/restore';
import Button from 'src/shared/ui/button/Button.vue';
import { confirmDialog } from 'src/shared/ui/dialog';
import { showToast } from 'src/shared/ui/toast';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { handleError } from 'src/shared/utils/misc';
import { computed, onMounted, ref } from 'vue';

import ScreenMessage from './ScreenMessage.vue';

const props = defineProps<{ groupId: string }>();

const page = injectStrict<Page>('page');

const permanentDate = ref<Date>();

onMounted(async () => {
  permanentDate.value = await appRuntime.realtime.hget(
    'page',
    page.id,
    'permanent-deletion-date',
  );
});

const relativeTime = computed(() => {
  if (permanentDate.value == null) {
    return undefined;
  }

  return permanentDate.value.getTime() - Date.now();
});

const realtimeCtx = useRealtimeContext();

const canRestore = computed(() => {
  const role = realtimeCtx.hget(
    'group-member',
    `${props.groupId}:${authStore().userId}`,
    'role',
  );

  return rolesMap()[role]?.permissions.editGroupPages;
});

async function _restorePage() {
  try {
    await restorePageDeletion(page.id);

    showToast({
      message: 'Page restored successfully.',
      type: 'positive',
    });
  } catch (error) {
    handleError(error);
  }
}

async function deletePermanently() {
  try {
    await confirmDialog({
      title: 'Delete page permanently',
      message: 'Are you sure you want to delete this page permanently?',
      confirm: 'Delete permanently',
      danger: true,
    });

    await deletePagePermanently(page.id);

    showToast({
      message: 'Page deleted permanently.',
      type: 'positive',
    });
  } catch (error) {
    handleError(error);
  }
}
</script>
