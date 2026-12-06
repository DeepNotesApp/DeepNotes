<template>
  <div>You do not have permission to access this page.</div>

  <template
    v-if="
      uiStore().loggedIn &&
      !realtimeCtx.loading &&
      !realtimeCtx.hget('group', page.knownGroupId, 'is-personal') &&
      realtimeCtx.hget('group', page.knownGroupId, 'are-join-requests-allowed')
    "
  >
    <Gap style="height: 12px" />

    <DeepBtn
      v-if="groupJoinRequestRejected == null"
      label="Request access"
      color="primary"
      @click="
        $q.dialog({
          component: RequestAccessDialog,

          componentProps: {
            groupId: page.knownGroupId,
          },
        })
      "
    />

    <DeepBtn
      v-if="groupJoinRequestRejected === false"
      label="Cancel request"
      color="negative"
      @click="_cancelJoinRequest()"
    />
  </template>

  <template v-if="!uiStore().loggedIn">
    <Gap style="height: 20px" />

    <div style="display: flex">
      <DeepBtn
        label="Login"
        color="primary"
        :href="
          multiModePath(
            `/login?redirect=${encodeURIComponent($route.fullPath)}`,
          )
        "
      />

      <Gap style="width: 24px" />

      <DeepBtn
        label="Register"
        color="primary"
        :href="
          multiModePath(
            `/register?redirect=${encodeURIComponent($route.fullPath)}`,
          )
        "
      />
    </div>
  </template>
</template>

<script setup lang="ts">
import { useRealtimeContext } from 'src/core/realtime/context';
import { authStore, uiStore } from 'src/core/stores';
import type { Page } from 'src/features/canvas/page';
import { cancelJoinRequest } from 'src/features/groups/api/join-requests/cancel';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import Gap from 'src/shared/components/Gap.vue';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { asyncDialog, handleError } from 'src/shared/utils/misc';
import { multiModePath } from 'src/shared/utils/misc';
import { computed } from 'vue';

import RequestAccessDialog from './RequestAccessDialog.vue';

const page = injectStrict<Page>('page');

const realtimeCtx = useRealtimeContext();

const groupJoinRequestRejected = computed(() =>
  realtimeCtx.hget(
    'group-join-request',
    `${page.knownGroupId}:${authStore().userId}`,
    'rejected',
  ),
);

async function _cancelJoinRequest() {
  try {
    await asyncDialog({
      title: 'Cancel join request',
      message: 'Are you sure you want to cancel your join request?',

      focus: 'cancel',

      cancel: { label: 'No', flat: true, color: 'primary' },
      ok: { label: 'Yes', flat: true, color: 'negative' },
    });

    await cancelJoinRequest({
      groupId: page.knownGroupId,
    });
  } catch (error: any) {
    handleError(error);
  }
}
</script>
