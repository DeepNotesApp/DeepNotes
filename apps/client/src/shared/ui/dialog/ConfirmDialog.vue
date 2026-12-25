<template>
  <Dialog
    ref="dialog"
    :title="title"
    :submit="confirm"
    :dismiss="dismiss"
    :danger="danger"
    @submit="dialog?.ok()"
  >
    <div class="whitespace-pre-line text-muted-foreground">{{ message }}</div>
  </Dialog>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';

import Dialog from './Dialog.vue';

const props = defineProps<{
  title: string;
  message: string;
  confirm: string;
  danger?: boolean;
}>();

// "Cancel" beside "Cancel invitation" does not say which one does it
const dismiss = computed(() =>
  props.confirm.startsWith('Cancel ')
    ? props.confirm.replace('Cancel', 'Keep')
    : 'Cancel',
);

const dialog = ref<InstanceType<typeof Dialog>>();
</script>
