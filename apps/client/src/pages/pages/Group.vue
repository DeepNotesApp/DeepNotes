<template>
  <template></template>
</template>

<script setup lang="ts">
import { route } from 'src/code/helpers';
import { pagesStore } from 'src/code/stores';
import { useMeta } from 'src/code/utils/use-meta';
import { onBeforeUpdate, onMounted } from 'vue';
useMeta(() => ({
  title: `Group ${route().value.params.groupId} - DeepNotes`,
}));

onMounted(async () => {
  console.log('Group page mounted');

  pagesStore().loading = false;
});

onBeforeUpdate(() => {
  console.log('Group page updated');
});
</script>
