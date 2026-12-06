<template>
  <template></template>
</template>

<script setup lang="ts">
import { route } from 'src/code/helpers';
import { groupNames } from 'src/code/pages/computed/graph';
import { getPageTitle } from 'src/code/pages/page-title';
import { usePages } from 'src/code/pages/use-pages';
import { pagesStore } from 'src/code/stores';
import { useMeta } from 'src/code/utils/use-meta';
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
