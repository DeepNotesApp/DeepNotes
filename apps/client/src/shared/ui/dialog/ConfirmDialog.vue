<template>
  <CustomDialog
    ref="dialogRef"
    card-style="max-width: 400px"
  >
    <template #body>
      <div class="px-5 pt-4 pb-2">
        <DialogTitle class="m-0 text-xl/8 font-medium">{{ title }}</DialogTitle>

        <div class="mt-2 whitespace-pre-line">{{ message }}</div>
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
          @click="dialogRef?.onDialogOK()"
        />
      </div>
    </template>
  </CustomDialog>
</template>

<script setup lang="ts">
import { DialogTitle } from 'reka-ui';
import CustomDialog from 'src/shared/components/CustomDialog.vue';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import { ref } from 'vue';

defineProps<{ title: string; message: string }>();

const dialogRef = ref<InstanceType<typeof CustomDialog>>();
</script>
