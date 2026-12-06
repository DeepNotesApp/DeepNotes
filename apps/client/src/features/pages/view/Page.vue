<template>
  <template></template>
</template>

<script setup lang="ts">
import { groupNames } from 'src/core/computed/graph';
import { route } from 'src/core/helpers';
import { pagesStore } from 'src/core/stores';
import { getPageTitle } from 'src/features/pages/page-title';
import { usePages } from 'src/features/pages/use-pages';
import { useMeta } from 'src/shared/utils/use-meta';
import { onBeforeUpdate, onMounted } from 'vue';

const pages = usePages();

useMeta(() => {
  const page = pages?.react.page;

  if (page == null) {
    return { title: 'DeepNotes' };
  }

  const groupName = groupNames()(page.react.groupId).get().text;
  const pageTitle = getPageTitle(page.id, { prefer: 'absolute' }).text;

  return { title: `${pageTitle} - ${groupName}` };
});

onMounted(async () => {
  await pages.setupPage(route().value.params.pageId as string);

  pagesStore().loading = false;
});

onBeforeUpdate(async () => {
  await pages.setupPage(route().value.params.pageId as string);
});
</script>
