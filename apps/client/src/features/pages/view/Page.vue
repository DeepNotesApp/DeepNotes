<template>
  <template></template>
</template>

<script setup lang="ts">
import { groupNames } from 'src/core/computed/graph';
import { pagesStore } from 'src/core/stores';
import { getPageTitle } from 'src/features/pages/page-title';
import { usePages } from 'src/features/pages/use-pages';
import { route } from 'src/shared/utils/helpers';
import { useMeta } from 'src/shared/utils/use-meta';
import { onBeforeUpdate, onMounted } from 'vue';

const pages = usePages();

useMeta(() => {
  const page = pages?.page;

  if (page == null) {
    return { title: 'DeepNotes' };
  }

  const pageTitle = getPageTitle(page.id, { prefer: 'absolute' }).text;

  if (page.groupId == null) {
    return { title: pageTitle };
  }

  const groupName = groupNames()(page.groupId).get().text;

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
