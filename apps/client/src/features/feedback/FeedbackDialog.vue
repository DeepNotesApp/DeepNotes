<template>
  <Dialog
    ref="dialogRef"
    title="Give feedback"
    size="md"
    :submit-disabled="!canSend"
    :submitting="sending"
    submit="Send"
    @submit="send()"
  >
    <div class="text-muted-foreground">
      Tell us what you like, what is missing, or what went wrong. We read every
      message.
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
      label="Your email (optional, for a reply)"
      :hint="hint"
      :disabled="sending"
      :error="
        replyEmail.trim() !== '' && !isEmailValid
          ? 'Enter a valid email address'
          : undefined
      "
    />

    <Checkbox
      v-else
      v-model="anonymous"
      label="Send anonymously (not linked to your account)"
      :hint="hint"
      :disabled="sending"
    />

    <TurnstileWidget
      v-if="needsCheck"
      ref="turnstile"
      :site-key="turnstileSiteKey"
      class="min-h-[65px]"
      @token="turnstileToken = $event"
      @unavailable="checkUnavailable = true"
    />

    <Alert
      v-if="checkUnavailable"
      variant="destructive"
    >
      The check could not load. If you use a blocker, allow
      challenges.cloudflare.com, or sign in to send feedback.
    </Alert>
  </Dialog>
</template>

<script setup lang="ts">
import { maxFeedbackLength } from '@deeplib/misc';
import { uiStore } from 'src/core/stores';
import { sendFeedback } from 'src/features/feedback/api/send';
import TurnstileWidget from 'src/shared/components/TurnstileWidget.vue';
import Alert from 'src/shared/ui/alert/Alert.vue';
import Dialog from 'src/shared/ui/dialog/Dialog.vue';
import Checkbox from 'src/shared/ui/form/Checkbox.vue';
import TextArea from 'src/shared/ui/form/TextArea.vue';
import TextField from 'src/shared/ui/form/TextField.vue';
import { showToast } from 'src/shared/ui/toast';
import { handleError } from 'src/shared/utils/misc';
import type { Ref } from 'vue';
import { computed, ref } from 'vue';

const dialogRef = ref() as Ref<InstanceType<typeof Dialog>>;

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

    dialogRef.value.ok();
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
