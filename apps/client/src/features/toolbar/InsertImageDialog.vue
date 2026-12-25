<template>
  <Dialog
    ref="dialogRef"
    title="Insert image"
    :submit-disabled="
      fileType === 'local' ? localFile == null : imageURL === ''
    "
    submit="Insert"
    @submit="insertImage()"
  >
    <div
      role="radiogroup"
      aria-label="Where the image is"
      class="flex gap-5"
    >
      <Radio
        v-model="fileType"
        label="On this device"
        name="image-source"
        value="local"
      />

      <Radio
        v-model="fileType"
        label="On the web"
        name="image-source"
        value="external"
      />
    </div>

    <FileField
      v-if="fileType === 'local'"
      label="Image"
      accept="image/*"
      @change="localFile = $event"
    />

    <template v-else>
      <TextField
        v-model="imageURL"
        label="Image URL"
        type="url"
        :maxlength="maxUrlLength"
      />

      <Checkbox
        v-model="embedImage"
        label="Embed image"
        hint="Keeps a copy in the note, encrypted like the rest of it."
      />
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { maxUrlLength } from '@stdlib/misc';
import { usePages } from 'src/features/pages/use-pages';
import {
  IMAGE_TOO_LARGE,
  MAX_IMAGE_BYTES,
  readAsDataUrl,
} from 'src/features/text-editor/images';
import Dialog from 'src/shared/ui/dialog/Dialog.vue';
import Checkbox from 'src/shared/ui/form/Checkbox.vue';
import FileField from 'src/shared/ui/form/FileField.vue';
import Radio from 'src/shared/ui/form/Radio.vue';
import TextField from 'src/shared/ui/form/TextField.vue';
import { showToast } from 'src/shared/ui/toast';
import type { Ref } from 'vue';
import { ref } from 'vue';

const pages = usePages();

const dialogRef = ref() as Ref<InstanceType<typeof Dialog>>;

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

  dialogRef.value.ok();
}
</script>
