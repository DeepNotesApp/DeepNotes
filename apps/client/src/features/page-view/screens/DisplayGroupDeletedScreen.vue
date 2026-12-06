<template>
  <div>This group has been deleted.</div>

  <Gap style="height: 2px" />

  <div>
    It will be permanently deleted
    <b style="color: red">{{ relativeTimeStr(relativeTime) }}</b
    >.
  </div>

  <template v-if="canRestore">
    <Gap style="height: 13px" />

    <DeepBtn
      label="Restore group"
      color="secondary"
      @click="_restoreGroup"
    />

    <Gap style="height: 16px" />

    <DeepBtn
      label="Delete permanently"
      color="negative"
      @click="deletePermanently"
    />
  </template>
</template>

<script setup lang="ts">
import { rolesMap } from '@deeplib/misc';
import { relativeTimeStr } from '@stdlib/misc';
import { appRuntime } from 'src/core/app-runtime-state';
import { useRealtimeContext } from 'src/core/realtime/context';
import { authStore } from 'src/core/stores';
import { deleteGroupPermanently } from 'src/features/groups/api/deletion/delete-permanently';
import { restoreGroup } from 'src/features/groups/api/deletion/restore';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import Gap from 'src/shared/components/Gap.vue';
import { $quasar } from 'src/shared/utils/helpers';
import { asyncDialog, handleError } from 'src/shared/utils/misc';
import { computed, onMounted, ref } from 'vue';

const props = defineProps<{ groupId: string }>();

const permanentDate = ref<Date>();

onMounted(async () => {
  permanentDate.value = await appRuntime.realtime.hget(
    'group',
    props.groupId,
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

  return rolesMap()[role]?.permissions.editGroupSettings;
});

async function _restoreGroup() {
  try {
    await restoreGroup({
      groupId: props.groupId,
    });

    $quasar().notify({
      message: 'Group restored successfully.',
      color: 'positive',
    });
  } catch (error: any) {
    handleError(error);
  }
}

async function deletePermanently() {
  try {
    await asyncDialog({
      title: 'Delete group permanently',
      message: 'Are you sure you want to delete this group permanently?',

      focus: 'cancel',

      cancel: { label: 'No', flat: true, color: 'primary' },
      ok: { label: 'Yes', flat: true, color: 'negative' },
    });

    await deleteGroupPermanently({
      groupId: props.groupId,
    });

    $quasar().notify({
      message: 'Group deleted permanently.',
      color: 'positive',
    });
  } catch (error: any) {
    handleError(error);
  }
}
</script>
