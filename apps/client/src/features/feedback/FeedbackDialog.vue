<template>
  <CustomDialog
    ref="dialogRef"
    :card-style="{ width: '560px', maxWidth: '95vw' }"
  >
    <template #header>
      <div class="relative px-5 py-3">
        <DialogTitle
          as="div"
          class="text-xl/8 font-medium"
          >Give feedback</DialogTitle
        >
      </div>
    </template>

    <template #body>
      <div class="relative p-5">
        <div class="mb-3 text-muted-foreground">
          Tell us what you like, what is missing, or what went wrong. We read
          every message.
        </div>

        <TextArea
          v-model="message"
          autofocus
          placeholder="Your feedback"
          aria-label="Your feedback"
          :maxlength="maxFeedbackLength"
          counter
          :disabled="sending"
          class="max-h-[50vh] min-h-60 overflow-y-auto"
          @keydown.ctrl.enter.prevent="send()"
          @keydown.meta.enter.prevent="send()"
        />

        <TextField
          v-if="!uiStore().loggedIn"
          v-model="replyEmail"
          type="email"
          dense
          class="mt-3"
          label="Your email (optional, for a reply)"
          :disable="sending"
          :error="
            replyEmail.trim() !== '' && !isEmailValid
              ? 'Enter a valid email address'
              : undefined
          "
        />

        <Checkbox
          class="mt-2"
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
          class="mt-2 text-destructive"
        >
          The check could not load. If you use a blocker, allow
          challenges.cloudflare.com, or sign in to send feedback.
        </div>

        <div
          class="mt-2 text-muted-foreground"
          style="font-size: 13px"
        >
          {{ hint }}
        </div>
      </div>
    </template>

    <template #footer>
      <div class="flex flex-wrap items-center justify-end gap-2 px-5 py-3">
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
import { DialogTitle } from 'reka-ui';
import { uiStore } from 'src/core/stores';
import { sendFeedback } from 'src/features/feedback/api/send';
import Checkbox from 'src/shared/components/Checkbox.vue';
import CustomDialog from 'src/shared/components/CustomDialog.vue';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import TextArea from 'src/shared/components/TextArea.vue';
import TextField from 'src/shared/components/TextField.vue';
import TurnstileWidget from 'src/shared/components/TurnstileWidget.vue';
import { showToast } from 'src/shared/ui/toast';
import { handleError } from 'src/shared/utils/misc';
import type { Ref } from 'vue';
import { computed, ref } from 'vue';

const dialogRef = ref() as Ref<InstanceType<typeof CustomDialog>>;

const message = ref('');
const replyEmail = ref('');
const anonymous = ref(false);
const sending = ref(false);

// The address to answer a visitor at. Signed-in senders are answered at their
// account's, so anything left in the field from before signing in is not sent.
const visitorEmail = computed(() =>
  uiStore().loggedIn ? '' : replyEmail.value.trim(),
);

// What the sender is told about being told back, so that it is never a surprise
const hint = computed(() => {
  if (uiStore().loggedIn && !anonymous.value) {
    return 'We may reply at your account email.';
  }

  if (visitorEmail.value !== '') {
    return 'We may reply at this address.';
  }

  return uiStore().loggedIn
    ? 'We won’t be able to reply or tell you if it gets fixed.'
    : 'Without an email address, we can’t reply or tell you if it gets fixed.';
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
    (visitorEmail.value === '' || isEmailValid.value) &&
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
      replyEmail: visitorEmail.value || undefined,
      pagePath: window.location.pathname,
      anonymous: anonymous.value || undefined,
      turnstileToken: needsCheck.value
        ? turnstileToken.value ?? undefined
        : undefined,
    });

    showToast({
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
