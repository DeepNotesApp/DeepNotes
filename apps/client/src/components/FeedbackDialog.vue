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

        <q-input
          v-model="replyEmail"
          type="email"
          filled
          dense
          style="margin-top: 12px"
          label="Your email (optional, if you want an answer)"
          :disable="sending"
          :error="replyEmail.trim() !== '' && !isEmailValid"
          error-message="Enter a valid email address"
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
          :disable="
            message.trim() === '' || (replyEmail.trim() !== '' && !isEmailValid)
          "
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
const replyEmail = ref('');
const sending = ref(false);

const isEmailValid = computed(() =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(replyEmail.value.trim()),
);

async function send() {
  if (
    sending.value ||
    message.value.trim() === '' ||
    (replyEmail.value.trim() !== '' && !isEmailValid.value)
  ) {
    return;
  }

  sending.value = true;

  try {
    await sendFeedback({
      message: message.value,
      replyEmail: replyEmail.value.trim() || undefined,
      pagePath: window.location.pathname,
    });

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
