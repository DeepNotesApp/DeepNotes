<template>
  <Dialog
    ref="dialogRef"
    title="Insert link"
    submit="Insert"
    @submit="insertLink()"
  >
    <LinkURL
      ref="urlElem"
      v-model="url"
    />

    <template #actions>
      <Button
        variant="ghost"
        icon="mdi-note-plus"
        class="-ml-3"
        @click="createNewPage()"
      >
        New page
      </Button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { sleep, splitStr } from '@stdlib/misc';
import { createPageBacklink } from 'src/features/pages/api/backlinks/create';
import LinkURL from 'src/features/pages/ui/LinkURL.vue';
import { usePages } from 'src/features/pages/use-pages';
import Button from 'src/shared/ui/button/Button.vue';
import { openDialog } from 'src/shared/ui/dialog';
import Dialog from 'src/shared/ui/dialog/Dialog.vue';
import type { Ref } from 'vue';
import { onMounted, ref } from 'vue';

import NewPageDialog from '../pages/ui/NewPageDialog.vue';

const pages = usePages();

const dialogRef = ref() as Ref<InstanceType<typeof Dialog>>;

const url = ref('');
const urlElem = ref<InstanceType<typeof LinkURL>>();

let initialPageTitle = '';

onMounted(async () => {
  initialPageTitle = splitStr(getSelection()?.toString() ?? '', '\n')[0];

  await sleep();

  urlElem.value?.focus();
});

function insertLink() {
  const page = pages.page;

  if (page == null) {
    return;
  }

  page.editing.format((chain) => chain.setMark('link', { href: url.value }));

  dialogRef.value.ok();

  void createPageBacklink({
    sourcePageId: page.id,
    targetUrl: url.value,
  });
}

function createNewPage() {
  const page = pages.page;
  const groupId = page?.groupId;

  if (page == null || groupId == null) {
    return;
  }

  dialogRef.value.cancel();

  openDialog(NewPageDialog, {
    initialPageTitle,
    groupId,
  }).onOk(async (newPageUrl: string) => {
    page.editing.format((chain) => chain.setMark('link', { href: newPageUrl }));

    void createPageBacklink({
      sourcePageId: page.id,
      targetUrl: newPageUrl,
    });
  });
}
</script>
