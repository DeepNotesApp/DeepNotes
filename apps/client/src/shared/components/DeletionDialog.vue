<template>
  <CustomDialog ref="dialogRef">
    <template #body>
      <div class="px-5 pt-4 pb-2">
        <DialogTitle class="m-0 text-xl/8 font-medium">
          Delete {{ subject }}
        </DialogTitle>

        <div class="mt-2">
          Are you sure you want to delete
          {{ subject.endsWith('s') ? 'these' : 'this' }} {{ subject }}?
        </div>

        <Checkbox
          v-model="deletePermanently"
          label="Delete permanently"
          class="my-3"
        />
      </div>
    </template>

    <template #footer>
      <div class="flex justify-end gap-2 p-2">
        <DeepBtn
          flat
          autofocus
          color="primary"
          label="No"
          @click="dialogRef?.onDialogCancel()"
        />

        <DeepBtn
          flat
          color="negative"
          label="Yes"
          @click="dialogRef?.onDialogOK({ deletePermanently })"
        />
      </div>
    </template>
  </CustomDialog>
</template>

<script setup lang="ts">
import { DialogTitle } from 'reka-ui';
import Checkbox from 'src/shared/components/Checkbox.vue';
import CustomDialog from 'src/shared/components/CustomDialog.vue';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import { ref } from 'vue';

defineProps<{
  /** What is deleted: "page", "notes"... */
  subject: string;
}>();

const dialogRef = ref<InstanceType<typeof CustomDialog>>();

const deletePermanently = ref(false);
</script>
