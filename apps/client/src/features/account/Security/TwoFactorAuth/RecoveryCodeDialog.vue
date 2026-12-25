<template>
  <Dialog
    ref="dialogRef"
    title="Save your recovery codes"
    submit="Done"
    @submit="dialogRef.ok()"
  >
    <div class="text-muted-foreground">
      Each one logs you in once, if you lose access to your authenticator app.
    </div>

    <div
      class="grid justify-center gap-1 rounded-md border border-border bg-muted px-4 py-3 text-center text-base select-text"
    >
      <code
        v-for="recoveryCode in recoveryCodes"
        :key="recoveryCode"
        class="select-text"
      >
        {{ recoveryCode }}
      </code>
    </div>

    <div class="flex flex-wrap gap-2">
      <Button
        variant="outline"
        icon="mdi-content-copy"
        @click="copyRecoveryCodes()"
      >
        Copy
      </Button>

      <Button
        variant="outline"
        icon="mdi-download"
        @click="downloadRecoveryCodes()"
      >
        Download
      </Button>

      <Button
        variant="outline"
        icon="mdi-printer"
        @click="printRecoveryCodes()"
      >
        Print
      </Button>
    </div>

    <Alert variant="destructive">
      They are not shown again. Keep them somewhere safe that you can reach
      without this account.
    </Alert>
  </Dialog>
</template>

<script setup lang="ts">
import { setClipboardText } from '@stdlib/misc';
import { saveAs } from 'file-saver';
import Alert from 'src/shared/ui/alert/Alert.vue';
import Button from 'src/shared/ui/button/Button.vue';
import Dialog from 'src/shared/ui/dialog/Dialog.vue';
import { showToast } from 'src/shared/ui/toast';
import type { Ref } from 'vue';
import { ref } from 'vue';

const dialogRef = ref() as Ref<InstanceType<typeof Dialog>>;

const props = defineProps<{
  recoveryCodes: string[];
}>();

const recoveryCodes = ref(props.recoveryCodes);

async function copyRecoveryCodes() {
  await setClipboardText(recoveryCodes.value.join('\n'));

  showToast({ message: 'Copied to clipboard.', type: 'positive' });
}

function printRecoveryCodes() {
  // Create a new window with the recovery codes
  const newWindow = window.open('', 'Print');

  if (newWindow == null) {
    return;
  }

  // Write the recovery codes to the new window
  newWindow.document.write(`<pre>${recoveryCodes.value.join('\n')}</pre>`);

  // Call the print function on the new window
  newWindow.print();

  // Close the new window
  newWindow.close();
}

function downloadRecoveryCodes() {
  saveAs(
    new Blob([recoveryCodes.value.join('\n')], { type: 'text/plain' }),
    'DeepNotes recovery codes.txt',
  );
}
</script>
