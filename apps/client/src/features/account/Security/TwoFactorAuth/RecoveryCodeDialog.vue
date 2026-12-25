<template>
  <CustomDialog
    ref="dialogRef"
    :maximized="maximized"
    :card-style="{
      width: maximized ? undefined : '400px',
    }"
  >
    <template #header>
      <div class="relative px-5 py-3">
        <DialogTitle
          as="div"
          class="text-xl/8 font-medium"
          >Save your Recovery Codes</DialogTitle
        >
      </div>
    </template>

    <template #body>
      <div class="relative flex flex-1 flex-col p-5">
        <div>
          These are one-time use recovery codes that can be used to access your
          account in case you lose access to your authenticator app:
        </div>

        <Gap class="h-6" />

        <div class="flex">
          <div class="recovery-codes flex-1 font-bold">
            <div
              v-for="recoveryCode in recoveryCodes"
              :key="recoveryCode"
            >
              {{ recoveryCode }}
            </div>
          </div>

          <Gap class="w-4" />

          <div class="flex flex-none flex-col gap-4">
            <Tooltip
              text="Copy"
              side="left"
            >
              <DeepBtn
                icon="mdi-content-copy"
                color="primary"
                class="w-9.5 px-0"
                aria-label="Copy"
                @click="copyRecoveryCodes()"
              />
            </Tooltip>

            <Tooltip
              text="Download"
              side="left"
            >
              <DeepBtn
                icon="mdi-download"
                color="primary"
                class="w-9.5 px-0"
                aria-label="Download"
                @click="downloadRecoveryCodes()"
              />
            </Tooltip>

            <Tooltip
              text="Print"
              side="left"
            >
              <DeepBtn
                icon="mdi-printer"
                color="primary"
                class="w-9.5 px-0"
                aria-label="Print"
                @click="printRecoveryCodes()"
              />
            </Tooltip>
          </div>
        </div>

        <Gap class="h-6" />

        <div class="text-destructive">These won't be displayed again.</div>
        <div>Make sure to store them in a safe and accessible place.</div>
      </div>
    </template>

    <template #footer>
      <div class="flex flex-wrap items-center justify-end gap-2 p-2">
        <DeepBtn
          flat
          label="Finish"
          color="positive"
          @click="dialogRef.onDialogOK()"
        />
      </div>
    </template>
  </CustomDialog>
</template>

<script setup lang="ts">
import { BREAKPOINT_SM_MIN } from '@stdlib/misc';
import { setClipboardText } from '@stdlib/misc';
import { saveAs } from 'file-saver';
import { DialogTitle } from 'reka-ui';
import { uiStore } from 'src/core/stores';
import CustomDialog from 'src/shared/components/CustomDialog.vue';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import Gap from 'src/shared/components/Gap.vue';
import { showToast } from 'src/shared/ui/toast';
import { Tooltip } from 'src/shared/ui/tooltip';
import type { Ref } from 'vue';
import { computed, ref } from 'vue';

const dialogRef = ref() as Ref<InstanceType<typeof CustomDialog>>;

const props = defineProps<{
  recoveryCodes: string[];
}>();

const maximized = computed(() => uiStore().width < BREAKPOINT_SM_MIN);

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

<style scoped>
.recovery-codes :deep(*) {
  font-family: ui-monospace, 'Cascadia Mono', 'Segoe UI Mono', 'Ubuntu Mono',
    'Roboto Mono', Menlo, Monaco, Consolas, monospace;

  font-size: 17px;
}
</style>
