<template>
  <AuthLayout
    title="Create your account"
    subtitle="Your notes are encrypted on your device, so only you can read them."
  >
    <form
      class="grid gap-5"
      novalidate
      @submit.prevent="submit()"
    >
      <Field
        id="email"
        label="Email"
        hint="The server can read it. Used to identify and contact you."
      >
        <Input
          id="email"
          v-model="email"
          type="email"
          name="email"
          autocomplete="username"
          aria-describedby="email-hint"
          :maxlength="maxEmailLength"
        />
      </Field>

      <Field
        id="password"
        label="Password"
      >
        <PasswordInput
          id="password"
          v-model="password"
          name="password"
          autocomplete="new-password"
        />

        <PasswordStrength :password="password" />
      </Field>

      <Field
        id="repeat-password"
        label="Repeat password"
      >
        <PasswordInput
          id="repeat-password"
          v-model="repeatPassword"
          name="repeat-password"
          autocomplete="new-password"
        />
      </Field>

      <Field
        id="heard-from"
        label="How did you hear about DeepNotes? (optional)"
        hint="Stored with your account as one of these choices, nothing more. It only tells the maintainer where to spend time."
      >
        <Select
          id="heard-from"
          v-model="heardFrom"
          name="heard-from"
          aria-describedby="heard-from-hint"
          :options="HEARD_FROM_CHOICES"
          placeholder="Prefer not to say"
        />
      </Field>

      <Alert>
        Keep your password safe. It cannot be reset or recovered: if you forget
        it, your notes cannot be read again.
      </Alert>

      <Checkbox
        id="agree"
        v-model="agreed"
      >
        I have read and agree to the
        <!-- A new tab, so what was typed stays here -->
        <router-link
          :to="{ name: 'privacy-policy' }"
          target="_blank"
          class="underline underline-offset-2"
        >
          Privacy Policy
        </router-link>
        and
        <router-link
          :to="{ name: 'terms-of-service' }"
          target="_blank"
          class="underline underline-offset-2"
          >Terms of Service</router-link
        >.
      </Checkbox>

      <!-- Keeps bots out: registering mails the address given -->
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

      <SubmitButton :busy="busy">Create account</SubmitButton>
    </form>

    <template #footer>
      Already registered?
      <router-link
        :to="{ name: 'login', query: $route.query }"
        class="font-medium"
      >
        Log in
      </router-link>
    </template>
  </AuthLayout>
</template>

<script setup lang="ts">
import { maxEmailLength } from '@stdlib/misc';
import { appStorages } from 'src/core/app-storages';
import { trpcClient } from 'src/core/trpc';
import { deriveDeviceUserValues } from 'src/features/auth/derive-user-values';
import { getRegistrationValues } from 'src/features/auth/register';
import { registrationFormError } from 'src/features/auth/registration-form';
import {
  forgetSignupRef,
  HEARD_FROM_CHOICES,
  storedSignupRef,
} from 'src/features/auth/signup-source';
import AuthLayout from 'src/features/auth/ui/AuthLayout.vue';
import SubmitButton from 'src/features/auth/ui/SubmitButton.vue';
import { useSubmit } from 'src/features/auth/use-submit';
import PasswordStrength from 'src/shared/components/PasswordStrength.vue';
import TurnstileWidget from 'src/shared/components/TurnstileWidget.vue';
import Alert from 'src/shared/ui/alert/Alert.vue';
import Checkbox from 'src/shared/ui/checkbox/Checkbox.vue';
import Field from 'src/shared/ui/field/Field.vue';
import Input from 'src/shared/ui/input/Input.vue';
import PasswordInput from 'src/shared/ui/input/PasswordInput.vue';
import Select from 'src/shared/ui/select/Select.vue';
import { $quasar, route, router } from 'src/shared/utils/helpers';
import { asyncDialog } from 'src/shared/utils/misc';
import { useMeta } from 'src/shared/utils/use-meta';
import { zxcvbn } from 'src/shared/utils/zxcvbn';
import { ref } from 'vue';

useMeta(() => ({
  title: 'Register - DeepNotes',
}));

const email = ref('');
const password = ref('');
const repeatPassword = ref('');

const agreed = ref(false);
const heardFrom = ref('');

const turnstileSiteKey = process.env.TURNSTILE_SITE_KEY ?? '';
const turnstile = ref<{ reset: () => void }>();
const turnstileToken = ref<string | null>(null);
const checkUnavailable = ref(false);

const { busy, error, submit } = useSubmit(register);

async function register() {
  const formError = registrationFormError({
    email: email.value,
    password: password.value,
    repeatPassword: repeatPassword.value,
    agreed: agreed.value,
    check:
      turnstileSiteKey === ''
        ? undefined
        : {
            token: turnstileToken.value,
            unavailable: checkUnavailable.value,
          },
  });

  if (formError != null) {
    throw new Error(formError);
  }

  // Check password strength

  const { score } = await zxcvbn(password.value);

  if (score <= 0) {
    throw new Error('Password is too weak. Please use a stronger password.');
  }

  if (score <= 2) {
    await asyncDialog({
      title: 'Weak password',
      html: true,
      message:
        'Your password is relatively weak.<br/>Are you sure you want to continue?',
      style: { width: 'max-content', padding: '4px 8px' },

      focus: 'cancel',

      cancel: { label: 'No', flat: true, color: 'primary' },
      ok: { label: 'Yes', flat: true, color: 'negative' },
    });
  }

  const derivedUserValues = await deriveDeviceUserValues({
    email: email.value,
    password: password.value,
  });

  const registrationValues = await getRegistrationValues({
    derivedUserValues,
  });

  try {
    await trpcClient.users.account.register.mutate({
      email: email.value,
      loginHash: derivedUserValues.loginHash,

      ...registrationValues,

      // Optional, and never a reason for the server to refuse: it keeps only allowed values
      signupRef: storedSignupRef(appStorages.local) ?? undefined,
      signupHeardFrom: heardFrom.value || undefined,

      turnstileToken: turnstileToken.value ?? undefined,
    });
  } catch (thrown) {
    // The token works once: a new one for the next try
    turnstile.value?.reset();

    throw thrown;
  }

  // Counted once: the tag served its purpose
  forgetSignupRef(appStorages.local);

  appStorages.session.setItem('email', email.value);

  if (process.env.SEND_EMAILS !== 'false') {
    $quasar().notify({
      message: 'Verification email sent.',
      type: 'positive',
    });

    await router().push({
      name: 'finish-registration',
      query: route().value.query,
    });
  } else {
    $quasar().notify({
      message: 'User registered successfully.',
      type: 'positive',
    });

    await router().push({ name: 'login' });
  }
}
</script>
