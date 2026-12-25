<template>
  <Dialog
    ref="dialog"
    :title="`Delete ${subject}`"
    submit="Delete"
    danger
    @submit="dialog?.ok({ deletePermanently })"
  >
    <div class="text-muted-foreground">
      Are you sure you want to delete
      {{ subject.endsWith('s') ? 'these' : 'this' }} {{ subject }}?
    </div>

    <Checkbox
      v-model="deletePermanently"
      label="Delete permanently"
    />
  </Dialog>
</template>

<script setup lang="ts">
import Checkbox from 'src/shared/ui/form/Checkbox.vue';
import { ref } from 'vue';

import Dialog from './Dialog.vue';

defineProps<{
  /** What is deleted: "page", "pages"... */
  subject: string;
}>();

const dialog = ref<InstanceType<typeof Dialog>>();

const deletePermanently = ref(false);
</script>
