<template>
  <Dialog
    ref="dialog"
    :title="title"
    submit="Continue"
    @submit="dialog?.ok(value)"
  >
    <div
      :id="messageId"
      class="whitespace-pre-line text-muted-foreground"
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
  </Dialog>
</template>

<script setup lang="ts">
import TextField from 'src/shared/ui/form/TextField.vue';
import { ref, useId } from 'vue';

import Dialog from './Dialog.vue';

defineProps<{
  title: string;
  message: string;
  type?: string;
  autocomplete?: string;
  inputmode?: string;
  maxlength?: number;
}>();

const dialog = ref<InstanceType<typeof Dialog>>();
const messageId = useId();

const value = ref('');
</script>
