<template>
  <CustomDialog ref="dialogRef">
    <template #header>
      <div
        style="padding: 12px 20px"
        class="relative"
      >
        <div class="text-xl/8 font-medium">Insert image</div>
      </div>
    </template>

    <template #body>
      <div
        style="padding: 20px; display: flex; flex-direction: column"
        class="relative"
      >
        <q-radio
          label="Local image:"
          val="local"
          dense
          v-model="fileType"
        />

        <Gap style="height: 12px" />

        <q-file
          label="Click here to select"
          filled
          dense
          accept="image/*"
          :disable="fileType !== 'local'"
          v-model="localFile"
        >
          <template #prepend>
            <AppIcon name="mdi-image" />
          </template>
        </q-file>

        <Gap style="height: 24px" />

        <q-radio
          label="External image:"
          val="external"
          dense
          v-model="fileType"
        />

        <Gap style="height: 12px" />

        <TextField
          label="Image URL"
          dense
          accept="image/*"
          :disable="fileType !== 'external'"
          v-model="imageURL"
          :maxlength="maxUrlLength"
        />

        <Gap style="height: 12px" />

        <q-checkbox
          label="Embed image"
          dense
          v-model="embedImage"
        />
      </div>
    </template>

    <template #footer>
      <div class="flex flex-wrap items-center justify-end gap-2 p-2">
        <DeepBtn
          flat
          label="Cancel"
          color="primary"
          @click="dialogRef.onDialogCancel()"
        />

        <DeepBtn
          flat
          label="Ok"
          color="primary"
          @click="insertImage"
        />
      </div>
    </template>
  </CustomDialog>
</template>

<script setup lang="ts">
import { maxUrlLength } from '@stdlib/misc';
import { usePages } from 'src/features/pages/use-pages';
import {
  IMAGE_TOO_LARGE,
  MAX_IMAGE_BYTES,
  readAsDataUrl,
} from 'src/features/text-editor/images';
import AppIcon from 'src/shared/components/AppIcon.vue';
import CustomDialog from 'src/shared/components/CustomDialog.vue';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import Gap from 'src/shared/components/Gap.vue';
import TextField from 'src/shared/components/TextField.vue';
import { $quasar } from 'src/shared/utils/helpers';
import type { Ref } from 'vue';
import { ref } from 'vue';

const pages = usePages();

const dialogRef = ref() as Ref<InstanceType<typeof CustomDialog>>;

const fileType = ref('local');

const localFile = ref<File>();
const imageURL = ref('');

const embedImage = ref(false);

async function insertImage() {
  const page = pages.page;

  if (page == null) {
    return;
  }

  if (fileType.value !== 'local' && !embedImage.value) {
    page.editing.format((chain) =>
      chain.setImage({
        src: imageURL.value,
      }),
    );
  } else {
    let imageBlob;

    if (fileType.value === 'local') {
      if (localFile.value == null) {
        return;
      }

      imageBlob = localFile.value;
    } else {
      try {
        imageBlob = await (await fetch(imageURL.value)).blob();
      } catch {
        $quasar().notify({
          message:
            'This image cannot be read from here. Insert it without embedding it, or download it first.',
          color: 'negative',
        });
        return;
      }
    }

    if (imageBlob.size > MAX_IMAGE_BYTES) {
      $quasar().notify({ message: IMAGE_TOO_LARGE, color: 'negative' });
      return;
    }

    const src = await readAsDataUrl(imageBlob);

    page.editing.format((chain) => chain.setImage({ src }));
  }

  dialogRef.value.onDialogOK();
}
</script>
