<template>
  <template></template>
</template>

<script setup lang="ts">
import { appRuntime } from 'src/code/app-runtime-state';
import { groupNames } from 'src/code/pages/computed/graph';
import { getPageTitle } from 'src/code/pages/page-title';

useMeta(() => {
  const page = appRuntime.pages?.react.page;

  if (page == null) {
    return { title: 'DeepNotes' };
  }

  const groupName = groupNames()(page.react.groupId).get().text;
  const pageTitle = getPageTitle(page.id, { prefer: 'absolute' }).text;

  return { title: `${pageTitle} - ${groupName}` };
});

onMounted(async () => {
  await appRuntime.pages.setupPage(route().value.params.pageId as string);

  pagesStore().loading = false;
});

onBeforeUpdate(async () => {
  await appRuntime.pages.setupPage(route().value.params.pageId as string);
});
</script>
