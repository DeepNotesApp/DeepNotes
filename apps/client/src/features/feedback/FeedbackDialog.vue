<template>
  <CustomDialog
    ref="dialogRef"
    :card-style="{ width: '560px', maxWidth: '95vw' }"
  >
    <template #header>
      <div
        style="padding: 12px 20px"
        class="relative"
      >
        <div class="text-xl/8 font-medium">Give feedback</div>
      </div>
    </template>

    <template #body>
      <div
        style="padding: 20px"
        class="relative"
      >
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
          :maxlength="maxFeedbackLength"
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

        <q-checkbox
          v-if="uiStore().loggedIn"
          v-model="anonymous"
          label="Send anonymously (not linked to your account)"
          :disable="sending"
        />

        <TurnstileWidget
          v-if="needsCheck"
          ref="turnstile"
          :site-key="turnstileSiteKey"
          style="margin-top: 12px; min-height: 65px"
          @token="turnstileToken = $event"
          @unavailable="checkUnavailable = true"
        />

        <div
          v-if="checkUnavailable"
          style="margin-top: 8px; color: var(--q-negative)"
        >
          The check could not load. If you use a blocker, allow
          challenges.cloudflare.com, or sign in to send feedback.
        </div>

        <div
          style="
            margin-top: 8px;
            font-size: 13px;
            color: var(--muted-foreground);
          "
        >
          {{ hint }}
        </div>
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
          :disable="sending"
          @click="dialogRef.onDialogCancel()"
        />

        <DeepBtn
          flat
          label="Send"
          type="submit"
          color="primary"
          :loading="sending"
          :disable="!canSend"
          @click.prevent="send()"
        />
      </div>
    </template>
  </CustomDialog>
</template>

<script setup lang="ts">
import { maxFeedbackLength } from '@deeplib/misc';
import { uiStore } from 'src/core/stores';
import { sendFeedback } from 'src/features/feedback/api/send';
import CustomDialog from 'src/shared/components/CustomDialog.vue';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import TurnstileWidget from 'src/shared/components/TurnstileWidget.vue';
import { $quasar } from 'src/shared/utils/helpers';
import { handleError } from 'src/shared/utils/misc';
import type { Ref } from 'vue';
import { computed, ref } from 'vue';

const dialogRef = ref() as Ref<InstanceType<typeof CustomDialog>>;

const message = ref('');
const replyEmail = ref('');
const anonymous = ref(false);
const sending = ref(false);

// What the sender is told about being told back, so that it is never a surprise
const hint = computed(() => {
  if (replyEmail.value.trim() !== '') {
    return 'We will email this address once we have read your feedback.';
  }

  if (!uiStore().loggedIn) {
    return 'Add your email if you want to know when we have read it.';
  }

  return anonymous.value
    ? 'Without an email address, we cannot tell you when we have read it.'
    : 'We will email your account address once we have read your feedback.';
});

// Visitors who are not signed in must pass a check, when the app has one
const turnstileSiteKey = process.env.TURNSTILE_SITE_KEY ?? '';
const needsCheck = computed(
  () => !uiStore().loggedIn && turnstileSiteKey !== '',
);
const turnstile = ref<{ reset: () => void }>();
const turnstileToken = ref<string | null>(null);
const checkUnavailable = ref(false);

const isEmailValid = computed(() =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(replyEmail.value.trim()),
);

const canSend = computed(
  () =>
    message.value.trim() !== '' &&
    (replyEmail.value.trim() === '' || isEmailValid.value) &&
    (!needsCheck.value || turnstileToken.value != null),
);

async function send() {
  if (sending.value || !canSend.value) {
    return;
  }

  sending.value = true;

  try {
    await sendFeedback({
      message: message.value,
      replyEmail: replyEmail.value.trim() || undefined,
      pagePath: window.location.pathname,
      anonymous: anonymous.value || undefined,
      turnstileToken: needsCheck.value
        ? turnstileToken.value ?? undefined
        : undefined,
    });

    $quasar().notify({
      message: 'Thank you for your feedback!',
      type: 'positive',
    });

    dialogRef.value.onDialogOK();
  } catch (error) {
    // The dialog stays open, so what was written is not lost. The token is
    // used up even when the sending failed, so a new one is needed.
    turnstile.value?.reset();

    handleError(error);
  } finally {
    sending.value = false;
  }
}
</script>
