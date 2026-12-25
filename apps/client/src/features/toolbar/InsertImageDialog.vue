<template>
  <CustomDialog ref="dialogRef">
    <template #header>
      <div class="relative px-5 py-3">
        <DialogTitle
          as="div"
          class="text-xl/8 font-medium"
          >Insert image</DialogTitle
        >
      </div>
    </template>

    <template #body>
      <div class="relative flex flex-col p-5">
        <Radio
          label="Local image:"
          name="image-source"
          value="local"
          v-model="fileType"
        />

        <Gap class="h-3" />

        <input
          type="file"
          accept="image/*"
          aria-label="Local image"
          :disabled="fileType !== 'local'"
          :class="
            cn(
              fieldClasses,
              'h-9 cursor-pointer px-2.5 py-1.5 text-sm file:mr-3 file:cursor-pointer file:border-0 file:bg-transparent file:p-0 file:font-medium file:text-foreground',
            )
          "
          @change="onFileChange"
        />

        <Gap class="h-6" />

        <Radio
          label="External image:"
          name="image-source"
          value="external"
          v-model="fileType"
        />

        <Gap class="h-3" />

        <TextField
          label="Image URL"
          dense
          :disable="fileType !== 'external'"
          v-model="imageURL"
          :maxlength="maxUrlLength"
        />

        <Gap class="h-3" />

        <Checkbox
          label="Embed image"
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
import { DialogTitle } from 'reka-ui';
import { usePages } from 'src/features/pages/use-pages';
import {
  IMAGE_TOO_LARGE,
  MAX_IMAGE_BYTES,
  readAsDataUrl,
} from 'src/features/text-editor/images';
import Checkbox from 'src/shared/components/Checkbox.vue';
import CustomDialog from 'src/shared/components/CustomDialog.vue';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import Gap from 'src/shared/components/Gap.vue';
import Radio from 'src/shared/components/Radio.vue';
import TextField from 'src/shared/components/TextField.vue';
import { fieldClasses } from 'src/shared/ui/input/classes';
import { showToast } from 'src/shared/ui/toast';
import { cn } from 'src/shared/ui/utils';
import type { Ref } from 'vue';
import { ref } from 'vue';

const pages = usePages();

const dialogRef = ref() as Ref<InstanceType<typeof CustomDialog>>;

const fileType = ref('local');

const localFile = ref<File>();
const imageURL = ref('');

function onFileChange(event: Event) {
  localFile.value = (event.target as HTMLInputElement).files?.[0];
}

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
        showToast({
          message:
            'This image cannot be read from here. Insert it without embedding it, or download it first.',
          type: 'negative',
        });
        return;
      }
    }

    if (imageBlob.size > MAX_IMAGE_BYTES) {
      showToast({ message: IMAGE_TOO_LARGE, type: 'negative' });
      return;
    }

    const src = await readAsDataUrl(imageBlob);

    page.editing.format((chain) => chain.setImage({ src }));
  }

  dialogRef.value.onDialogOK();
}
</script>
