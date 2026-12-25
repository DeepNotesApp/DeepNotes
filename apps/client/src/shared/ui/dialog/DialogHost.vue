<template>
  <DialogScope
    v-for="entry in dialogs.entries"
    :key="entry.id"
    :controller="entry.controller"
  >
    <component
      :is="entry.component"
      v-bind="entry.props"
    />
  </DialogScope>
</template>

<script setup lang="ts">
import { watch } from 'vue';
import { useRoute } from 'vue-router';

import { dialogs } from './dialogs';
import DialogScope from './DialogScope.vue';

const route = useRoute();

// A dialog is about the page it was opened on
watch(
  () => route.path,
  () => dialogs.cancelAll(),
);
</script>
