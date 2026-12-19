<template>
  <CustomDialog
    ref="dialogRef"
    :maximized="maximized"
    :card-style="{
      width: maximized ? undefined : '400px',
    }"
  >
    <template #header>
      <div
        style="padding: 12px 20px"
        class="relative"
      >
        <div class="text-xl/8 font-medium">Save your Recovery Codes</div>
      </div>
    </template>

    <template #body>
      <div
        style="flex: 1; padding: 20px; display: flex; flex-direction: column"
        class="relative"
      >
        <div>
          These are one-time use recovery codes that can be used to access your
          account in case you lose access to your authenticator app:
        </div>

        <Gap style="height: 24px" />

        <div style="display: flex">
          <div
            class="recovery-codes"
            style="flex: 1; font-weight: bold"
          >
            <div
              v-for="recoveryCode in recoveryCodes"
              :key="recoveryCode"
            >
              {{ recoveryCode }}
            </div>
          </div>

          <Gap style="width: 16px" />

          <div style="flex: none; display: flex; flex-direction: column">
            <q-btn
              color="primary"
              style="width: 38px"
              @click="
                async () => {
                  await setClipboardText(recoveryCodes.join('\n'));

                  $q.notify({
                    message: 'Copied to clipboard.',
                    type: 'positive',
                  });
                }
              "
            >
              <q-icon
                name="mdi-content-copy"
                size="23px"
                class="cursor-pointer"
                style="margin-right: -3px"
              >
                <q-tooltip
                  anchor="top middle"
                  self="bottom middle"
                  transition-show="jump-up"
                  transition-hide="jump-down"
                >
                  Copy
                </q-tooltip>
              </q-icon>
            </q-btn>

            <Gap style="height: 16px" />

            <q-btn
              color="primary"
              style="width: 38px"
              @click="downloadRecoveryCodes()"
            >
              <q-icon
                name="mdi-download"
                size="23px"
                class="cursor-pointer"
                style="margin-right: -3px"
              >
                <q-tooltip
                  anchor="top middle"
                  self="bottom middle"
                  transition-show="jump-up"
                  transition-hide="jump-down"
                >
                  Download
                </q-tooltip>
              </q-icon>
            </q-btn>

            <Gap style="height: 16px" />

            <q-btn
              color="primary"
              style="width: 38px"
              @click="printRecoveryCodes"
            >
              <q-icon
                name="mdi-printer"
                size="23px"
                class="cursor-pointer"
                style="margin-right: -3px"
              >
                <q-tooltip
                  anchor="top middle"
                  self="bottom middle"
                  transition-show="jump-up"
                  transition-hide="jump-down"
                >
                  Print
                </q-tooltip>
              </q-icon>
            </q-btn>
          </div>
        </div>

        <Gap style="height: 24px" />

        <div style="color: red">These won't be displayed again.</div>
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
import { uiStore } from 'src/core/stores';
import CustomDialog from 'src/shared/components/CustomDialog.vue';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import Gap from 'src/shared/components/Gap.vue';
import type { Ref } from 'vue';
import { computed, ref } from 'vue';

const dialogRef = ref() as Ref<InstanceType<typeof CustomDialog>>;

const props = defineProps<{
  recoveryCodes: string[];
}>();

const maximized = computed(() => uiStore().width < BREAKPOINT_SM_MIN);

const recoveryCodes = ref(props.recoveryCodes);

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
