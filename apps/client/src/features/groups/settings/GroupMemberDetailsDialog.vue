<template>
  <CustomDialog
    ref="dialogRef"
    card-style="width: 300px"
  >
    <template #header>
      <div
        style="padding: 12px 20px"
        class="relative text-xl/8 font-medium"
      >
        User details
      </div>
    </template>

    <template #body>
      <div
        style="position: relative; padding: 20px"
        class="relative"
      >
        <TextField
          label="User display name"
          dense
          :model-value="groupMemberNames()(`${groupId}:${userId}`).get().text"
          copy-btn
          readonly
        />

        <Gap style="height: 16px" />

        <TextField
          label="User ID"
          dense
          :model-value="userId"
          copy-btn
          readonly
        />

        <Gap style="height: 16px" />

        <TextField
          label="User public key"
          dense
          :model-value="userPublicKeyBase64"
          copy-btn
          readonly
        />

        <LoadingOverlay v-if="realtimeCtx.loading" />
      </div>
    </template>

    <template #footer>
      <div class="flex flex-wrap items-center justify-end gap-2 p-2">
        <DeepBtn
          label="Close"
          type="submit"
          flat
          color="primary"
          @click.prevent="dialogRef.onDialogOK()"
        />
      </div>
    </template>
  </CustomDialog>
</template>

<script setup lang="ts">
import { bytesToBase64 } from '@stdlib/base64';
import { createKeyring } from '@stdlib/crypto';
import { groupMemberNames } from 'src/core/computed/graph';
import { useRealtimeContext } from 'src/core/realtime/context';
import CustomDialog from 'src/shared/components/CustomDialog.vue';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import Gap from 'src/shared/components/Gap.vue';
import LoadingOverlay from 'src/shared/components/LoadingOverlay.vue';
import TextField from 'src/shared/components/TextField.vue';
import type { Ref } from 'vue';
import { computed, ref } from 'vue';

const dialogRef = ref() as Ref<InstanceType<typeof CustomDialog>>;

const realtimeCtx = useRealtimeContext();

const props = defineProps<{
  groupId: string;
  userId: string;
}>();

const userPublicKeyBase64 = computed(() => {
  const publicKeyringBytes = realtimeCtx.hget(
    'user',
    props.userId,
    'public-keyring',
  );

  if (publicKeyringBytes == null) {
    return '';
  }

  const publicKeyring = createKeyring(publicKeyringBytes);

  return bytesToBase64(publicKeyring.value);
});
</script>
