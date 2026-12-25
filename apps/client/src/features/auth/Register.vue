<template>
  <AuthLayout
    title="Create your account"
    subtitle="Free, with your notes encrypted in your browser before they are sent."
  >
    <form
      class="grid gap-5"
      novalidate
      @submit.prevent="submit()"
    >
      <TextField
        id="email"
        v-model="email"
        label="Email"
        type="email"
        name="email"
        autocomplete="username"
        :maxlength="maxEmailLength"
        hint="Used to log in and to contact you. Unlike your notes, the server can read it."
        :error="errorOf('email')"
      />

      <PasswordField
        id="password"
        v-model="password"
        label="Password"
        name="password"
        autocomplete="new-password"
        strength
        :error="errorOf('password')"
      />

      <PasswordField
        id="repeat-password"
        v-model="repeatPassword"
        label="Repeat password"
        name="repeat-password"
        autocomplete="new-password"
        :error="errorOf('repeat-password')"
      />

      <Alert>
        Keep your password safe. It cannot be reset or recovered: if you forget
        it, your notes cannot be read again.
      </Alert>

      <SelectField
        id="heard-from"
        v-model="heardFrom"
        label="How did you hear about DeepNotes? (optional)"
        hint="Stored with your account, to know where to spend time."
        :options="[
          { value: NOT_SAID, label: 'Prefer not to say' },
          ...HEARD_FROM_CHOICES,
        ]"
      />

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

      <div
        v-if="errorOf('agree')"
        role="alert"
        class="-mt-3 text-sm text-destructive"
      >
        {{ errorOf('agree') }}
      </div>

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

      <Button
        type="submit"
        class="w-full"
        :loading="busy"
      >
        Create account
      </Button>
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
import { rememberPlanChoice } from 'src/features/auth/after-login';
import { deriveDeviceUserValues } from 'src/features/auth/derive-user-values';
import { getRegistrationValues } from 'src/features/auth/register';
import {
  type RegistrationField,
  type RegistrationFormError,
  registrationFormError,
} from 'src/features/auth/registration-form';
import {
  forgetSignupRef,
  HEARD_FROM_CHOICES,
  storedSignupRef,
} from 'src/features/auth/signup-source';
import AuthLayout from 'src/features/auth/ui/AuthLayout.vue';
import { useSubmit } from 'src/features/auth/use-submit';
import TurnstileWidget from 'src/shared/components/TurnstileWidget.vue';
import Alert from 'src/shared/ui/alert/Alert.vue';
import Button from 'src/shared/ui/button/Button.vue';
import { confirmDialog } from 'src/shared/ui/dialog';
import Checkbox from 'src/shared/ui/form/Checkbox.vue';
import PasswordField from 'src/shared/ui/form/PasswordField.vue';
import SelectField from 'src/shared/ui/form/SelectField.vue';
import TextField from 'src/shared/ui/form/TextField.vue';
import { showToast } from 'src/shared/ui/toast';
import { route, router } from 'src/shared/utils/helpers';
import { useMeta } from 'src/shared/utils/use-meta';
import { zxcvbn } from 'src/shared/utils/zxcvbn';
import { ref, watch } from 'vue';

useMeta(() => ({
  title: 'Create a free account - DeepNotes',
  meta: {
    description: {
      name: 'description',
      content:
        'Create a free DeepNotes account: an encrypted infinite canvas for your notes, in any modern browser, with up to 50 pages.',
    },
  },
}));

const email = ref('');
const password = ref('');
const repeatPassword = ref('');

const agreed = ref(false);
const NOT_SAID = 'not-said';
const heardFrom = ref<string>(NOT_SAID);

const turnstileSiteKey = process.env.TURNSTILE_SITE_KEY ?? '';
const turnstile = ref<{ reset: () => void }>();
const turnstileToken = ref<string | null>(null);
const checkUnavailable = ref(false);

const { busy, error, submit } = useSubmit(register);

// Shown at the field, which takes the focus: on a phone the button is a screen
// away from the first fields
const formError = ref<RegistrationFormError>();

const errorOf = (field: RegistrationField) =>
  formError.value?.field === field ? formError.value.message : undefined;

watch(
  [email, password, repeatPassword, agreed],
  () => (formError.value = undefined),
);

async function register() {
  formError.value = registrationFormError({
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

  if (formError.value?.field != null) {
    document.getElementById(formError.value.field)?.focus();

    return;
  }

  if (formError.value != null) {
    throw new Error(formError.value.message);
  }

  // Check password strength

  const { score } = await zxcvbn(password.value);

  if (score <= 0) {
    throw new Error('Password is too weak. Please use a stronger password.');
  }

  if (score <= 2) {
    await confirmDialog({
      title: 'Weak password',
      message:
        'Your password is relatively weak.\nAre you sure you want to continue?',
      confirm: 'Use it anyway',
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
      signupHeardFrom:
        heardFrom.value === NOT_SAID ? undefined : heardFrom.value,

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
  rememberPlanChoice(route().value.query.plan, appStorages.local);

  if (process.env.SEND_EMAILS !== 'false') {
    showToast({
      message: 'Verification email sent.',
      type: 'positive',
    });

    await router().push({
      name: 'finish-registration',
      query: route().value.query,
    });
  } else {
    showToast({
      message: 'User registered successfully.',
      type: 'positive',
    });

    await router().push({ name: 'login' });
  }
}
</script>
