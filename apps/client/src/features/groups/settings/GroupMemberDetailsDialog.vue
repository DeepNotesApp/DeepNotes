<template>
  <Dialog
    ref="dialogRef"
    title="User details"
    :loading="realtimeCtx.loading"
  >
    <TextField
      label="Display name"
      :model-value="groupMemberNames()(`${groupId}:${userId}`).get().text"
      copyable
      readonly
    />

    <TextField
      label="User ID"
      :model-value="userId"
      copyable
      readonly
    />

    <TextField
      label="Public key"
      :model-value="userPublicKeyBase64"
      copyable
      readonly
    />
  </Dialog>
</template>

<script setup lang="ts">
import { bytesToBase64 } from '@stdlib/base64';
import { createKeyring } from '@stdlib/crypto';
import { groupMemberNames } from 'src/core/computed/graph';
import { useRealtimeContext } from 'src/core/realtime/context';
import Dialog from 'src/shared/ui/dialog/Dialog.vue';
import TextField from 'src/shared/ui/form/TextField.vue';
import type { Ref } from 'vue';
import { computed, ref } from 'vue';

const dialogRef = ref() as Ref<InstanceType<typeof Dialog>>;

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
