<template>
  <template></template>
</template>

<script setup lang="ts">
import { route } from 'src/core/helpers';
import { pagesStore } from 'src/core/stores';
import { useMeta } from 'src/shared/utils/use-meta';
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
