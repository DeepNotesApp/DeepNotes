<template>
  <CustomDialog ref="dialogRef">
    <template #header>
      <q-card-section style="padding: 12px 20px">
        <div class="text-h6">Insert link</div>
      </q-card-section>
    </template>

    <template #body>
      <q-card-section
        style="padding: 20px; display: flex; flex-direction: column"
      >
        <LinkURL
          ref="urlElem"
          v-model="url"
        />
      </q-card-section>
    </template>

    <template #footer>
      <q-card-actions
        align="right"
        style="padding: 12px 20px"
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
      </q-card-actions>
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
import { computed, onMounted, ref } from 'vue';

import NewPageDialog from '../canvas/properties/note/NewPageDialog.vue';

const pages = usePages();

const dialogRef = ref() as Ref<InstanceType<typeof CustomDialog>>;

const page = computed(() => pages.page);

const url = ref('');
const urlElem = ref<ComponentPublicInstance>();

let initialPageTitle = '';

onMounted(async () => {
  initialPageTitle = splitStr(getSelection()?.toString() ?? '', '\n')[0];

  await sleep();

  urlElem.value?.$el.focus();
});

function insertLink() {
  page.value.editing.format((chain) =>
    chain.setMark('link', { href: url.value }),
  );

  dialogRef.value.onDialogOK();

  void createPageBacklink({
    sourcePageId: page.value.id,
    targetUrl: url.value,
  });
}

function createNewPage() {
  const groupId = page.value.groupId;

  if (groupId == null) {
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
      page.value.editing.format((chain) =>
        chain.setMark('link', { href: newPageUrl }),
      );

      void createPageBacklink({
        sourcePageId: page.value.id,
        targetUrl: newPageUrl,
      });
    });
}
</script>
