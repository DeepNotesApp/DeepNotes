<template>
  <CustomDialog
    ref="dialogRef"
    card-style="max-width: 350px"
  >
    <template #body>
      <div class="px-5 pt-4 pb-2">
        <DialogTitle class="m-0 text-xl/8 font-medium">{{ title }}</DialogTitle>

        <div
          :id="messageId"
          class="mt-2 mb-3 whitespace-pre-line"
        >
          {{ message }}
        </div>

        <TextField
          v-model="value"
          autofocus
          :aria-labelledby="messageId"
          :type="type"
          :autocomplete="autocomplete"
          :inputmode="inputmode"
          :maxlength="maxlength"
        />
      </div>
    </template>

    <template #footer>
      <div class="flex justify-end gap-2 p-2">
        <DeepBtn
          flat
          color="primary"
          label="Cancel"
          @click="dialogRef?.onDialogCancel()"
        />

        <DeepBtn
          flat
          type="submit"
          color="primary"
          label="OK"
          @click.prevent="dialogRef?.onDialogOK(value)"
        />
      </div>
    </template>
  </CustomDialog>
</template>

<script setup lang="ts">
import { DialogTitle } from 'reka-ui';
import CustomDialog from 'src/shared/components/CustomDialog.vue';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import TextField from 'src/shared/components/TextField.vue';
import { ref, useId } from 'vue';

defineProps<{
  title: string;
  message: string;
  type?: string;
  autocomplete?: string;
  inputmode?: string;
  maxlength?: number;
}>();

const dialogRef = ref<InstanceType<typeof CustomDialog>>();
const messageId = useId();

const value = ref('');
</script>
