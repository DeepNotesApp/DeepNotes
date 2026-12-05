<template>
  <CustomDialog
    ref="dialogRef"
    :card-style="{ width: '560px', maxWidth: '95vw' }"
  >
    <template #header>
      <q-card-section style="padding: 12px 20px">
        <div class="text-h6">Give feedback</div>
      </q-card-section>
    </template>

    <template #body>
      <q-card-section style="padding: 20px">
        <div style="margin-bottom: 12px; color: var(--muted-foreground)">
          Tell us what you like, what is missing, or what went wrong. We read
          every message.
        </div>

        <q-input
          v-model="message"
          type="textarea"
          filled
          autofocus
          placeholder="Your feedback"
          :maxlength="FEEDBACK_MAX_LENGTH"
          counter
          :disable="sending"
          :input-style="{ minHeight: '240px', maxHeight: '50vh' }"
          @keydown.ctrl.enter.prevent="send()"
          @keydown.meta.enter.prevent="send()"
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
          :disable="sending"
          @click="dialogRef.onDialogCancel()"
        />

        <DeepBtn
          flat
          label="Send"
          type="submit"
          color="primary"
          :loading="sending"
          :disable="message.trim() === ''"
          @click.prevent="send()"
        />
      </q-card-actions>
    </template>
  </CustomDialog>
</template>

<script setup lang="ts">
import { sendFeedback } from 'src/code/areas/api-interface/feedback/send';
import { handleError } from 'src/code/utils/misc';
import type { Ref } from 'vue';

// Keep in sync with the limit of the app server
const FEEDBACK_MAX_LENGTH = 5000;

const dialogRef = ref() as Ref<InstanceType<typeof CustomDialog>>;

const message = ref('');
const sending = ref(false);

async function send() {
  if (sending.value || message.value.trim() === '') {
    return;
  }

  sending.value = true;

  try {
    await sendFeedback({ message: message.value });

    $quasar().notify({
      message: 'Thank you for your feedback!',
      type: 'positive',
    });

    dialogRef.value.onDialogOK();
  } catch (error: any) {
    // The dialog stays open, so what was written is not lost
    handleError(error);
  } finally {
    sending.value = false;
  }
}
</script>
