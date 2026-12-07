<template>
  <template></template>
</template>

<script setup lang="ts">
import { pagesStore } from 'src/core/stores';
import { route } from 'src/shared/utils/helpers';
import { useMeta } from 'src/shared/utils/use-meta';
import { onMounted } from 'vue';
useMeta(() => ({
  title: `Group ${route().value.params.groupId} - DeepNotes`,
}));

onMounted(async () => {
  pagesStore().loading = false;
});
</script>
