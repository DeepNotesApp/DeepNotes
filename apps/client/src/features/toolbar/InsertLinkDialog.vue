<template>
  <CustomDialog ref="dialogRef">
    <template #header>
      <div
        style="padding: 12px 20px"
        class="relative"
      >
        <div class="text-xl/8 font-medium">Insert link</div>
      </div>
    </template>

    <template #body>
      <div
        style="padding: 20px; display: flex; flex-direction: column"
        class="relative"
      >
        <LinkURL
          ref="urlElem"
          v-model="url"
        />
      </div>
    </template>

    <template #footer>
      <div
        style="padding: 12px 20px"
        class="flex flex-wrap items-center justify-end gap-2"
      >
        <DeepBtn
          flat
          label="Cancel"
          color="primary"
          @click="dialogRef.onDialogCancel()"
        />

        <DeepBtn
          flat
          label="New page"
          color="primary"
          @click="createNewPage()"
        />

        <DeepBtn
          label="Ok"
          type="submit"
          flat
          color="primary"
          @click.prevent="insertLink()"
        />
      </div>
    </template>
  </CustomDialog>
</template>

<script setup lang="ts">
import { sleep, splitStr } from '@stdlib/misc';
import { createPageBacklink } from 'src/features/pages/api/backlinks/create';
import LinkURL from 'src/features/pages/ui/LinkURL.vue';
import { usePages } from 'src/features/pages/use-pages';
import CustomDialog from 'src/shared/components/CustomDialog.vue';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import { $quasar } from 'src/shared/utils/helpers';
import type { ComponentPublicInstance, Ref } from 'vue';
import { onMounted, ref } from 'vue';

import NewPageDialog from '../pages/ui/NewPageDialog.vue';

const pages = usePages();

const dialogRef = ref() as Ref<InstanceType<typeof CustomDialog>>;

const url = ref('');
const urlElem = ref<ComponentPublicInstance>();

let initialPageTitle = '';

onMounted(async () => {
  initialPageTitle = splitStr(getSelection()?.toString() ?? '', '\n')[0];

  await sleep();

  urlElem.value?.$el.focus();
});

function insertLink() {
  const page = pages.page;

  if (page == null) {
    return;
  }

  page.editing.format((chain) => chain.setMark('link', { href: url.value }));

  dialogRef.value.onDialogOK();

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

  dialogRef.value.onDialogHide();

  $quasar()
    .dialog({
      component: NewPageDialog,

      componentProps: {
        initialPageTitle,
        groupId,
      },
    })
    .onOk(async (newPageUrl: string) => {
      page.editing.format((chain) =>
        chain.setMark('link', { href: newPageUrl }),
      );

      void createPageBacklink({
        sourcePageId: page.id,
        targetUrl: newPageUrl,
      });
    });
}
</script>
