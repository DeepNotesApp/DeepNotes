<template>
  <q-dialog
    ref="dialogRef"
    @hide="onDialogHide"
  >
    <q-card :style="cardStyle">
      <div
        style="padding: 12px 20px"
        class="relative"
      >
        <div class="text-xl/8 font-medium">Delete {{ subject }}</div>
      </div>

      <div
        style="padding: 12px 20px"
        class="relative"
      >
        <div>
          Are you sure you want to delete
          {{ subject?.endsWith('s') ? 'these' : 'this' }} {{ subject }}?
        </div>

        <Gap style="height: 10px" />

        <div style="padding-left: 16px">
          <Checkbox
            v-model="deletePermanently"
            label="Delete permanently"
          />
        </div>

        <Gap style="height: 10px" />
      </div>

      <div class="flex flex-wrap items-center justify-end gap-2 p-2">
        <DeepBtn
          flat
          autofocus
          color="primary"
          label="No"
          @click="onDialogCancel"
        />

        <DeepBtn
          flat
          color="negative"
          label="Yes"
          @click="onDialogOK({ deletePermanently })"
        />
      </div>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import type { QDialogProps } from 'quasar';
import { useDialogPluginComponent } from 'quasar';
import Checkbox from 'src/shared/components/Checkbox.vue';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import Gap from 'src/shared/components/Gap.vue';
import { ref } from 'vue';

defineEmits([...useDialogPluginComponent.emits]);

const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } =
  useDialogPluginComponent();

interface Props extends /* @vue-ignore */ QDialogProps {
  cardStyle?: unknown;
  subject?: string;
}

defineProps<Props>();

const deletePermanently = ref(false);
</script>
