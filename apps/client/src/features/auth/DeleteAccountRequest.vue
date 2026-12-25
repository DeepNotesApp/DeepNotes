<template>
  <AuthLayout
    title="Delete your account"
    subtitle="For when you can't log in. We send a link to the account's email address."
  >
    <div
      v-if="sent"
      class="grid justify-items-center gap-5 text-center"
      aria-live="polite"
    >
      <Mail
        class="text-muted-foreground"
        :size="40"
        :stroke-width="1.5"
        aria-hidden="true"
      />

      <div class="leading-relaxed">
        If there is an account for
        <strong class="block font-semibold wrap-anywhere">{{ email }}</strong>
        we've sent it a link. It expires in 1 hour. Nothing is deleted until you
        open it and confirm.
      </div>
    </div>

    <form
      v-else
      class="grid gap-5"
      novalidate
      @submit.prevent="submit()"
    >
      <Alert>
        Can you still log in? Then delete the account at once in Account
        settings, under General.
      </Alert>

      <Field
        id="email"
        label="Email of the account"
      >
        <Input
          id="email"
          v-model="email"
          type="email"
          name="email"
          autocomplete="username"
          :maxlength="maxEmailLength"
        />
      </Field>

      <!-- Keeps bots out: this mails the address given -->
      <TurnstileWidget
        v-if="turnstileSiteKey !== ''"
        ref="turnstile"
        class="min-h-[65px]"
        :site-key="turnstileSiteKey"
        @token="turnstileToken = $event"
        @unavailable="checkUnavailable = true"
      />

      <Alert
        v-if="error"
        variant="destructive"
        role="alert"
      >
        {{ error }}
      </Alert>

      <SubmitButton :busy="busy">Send me the link</SubmitButton>
    </form>

    <template #footer>
      <router-link
        :to="{ name: 'login' }"
        class="font-medium"
      >
        Go to log in
      </router-link>
    </template>
  </AuthLayout>
</template>

<script setup lang="ts">
import { Mail } from '@lucide/vue';
import { maxEmailLength, w3cEmailRegex } from '@stdlib/misc';
import { trpcClient } from 'src/core/trpc';
import AuthLayout from 'src/features/auth/ui/AuthLayout.vue';
import SubmitButton from 'src/features/auth/ui/SubmitButton.vue';
import { useSubmit } from 'src/features/auth/use-submit';
import TurnstileWidget from 'src/shared/components/TurnstileWidget.vue';
import Alert from 'src/shared/ui/alert/Alert.vue';
import Field from 'src/shared/ui/field/Field.vue';
import Input from 'src/shared/ui/input/Input.vue';
import { useMeta } from 'src/shared/utils/use-meta';
import { ref } from 'vue';

useMeta(() => ({
  title: 'Delete your account - DeepNotes',
}));

const email = ref('');
const sent = ref(false);

const turnstileSiteKey = process.env.TURNSTILE_SITE_KEY ?? '';
const turnstile = ref<{ reset: () => void }>();
const turnstileToken = ref<string | null>(null);
const checkUnavailable = ref(false);

const { busy, error, submit } = useSubmit(async () => {
  if (!w3cEmailRegex.test(email.value)) {
    throw new Error('Invalid email.');
  }

  if (turnstileSiteKey !== '' && turnstileToken.value == null) {
    throw new Error(
      checkUnavailable.value
        ? 'The check that keeps bots out could not load. Allow challenges.cloudflare.com and reload the page.'
        : 'Please wait for the check to finish.',
    );
  }

  try {
    await trpcClient.users.account.deletionByMail.request.mutate({
      email: email.value,
      turnstileToken: turnstileToken.value ?? undefined,
    });
  } catch (thrown) {
    // The token works once: a new one for the next try
    turnstile.value?.reset();

    throw thrown;
  }

  sent.value = true;
});
</script>
