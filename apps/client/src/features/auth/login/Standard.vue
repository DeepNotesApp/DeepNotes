<template>
  <div
    style="
      display: flex;
      justify-content: center;
      align-items: center;
      white-space: nowrap;
    "
  >
    Want a quick taste?

    <Gap style="width: 16px" />

    <DeepBtn
      label="Try the demo"
      color="primary"
      style="padding: 0px 10px; border-radius: 5px; font-size: 14px"
      @click="enterDemo()"
    />
  </div>

  <Gap style="height: 16px" />

  <TextField
    label="Email"
    v-model="email"
    type="email"
    name="email"
    autocomplete="username"
    :maxlength="maxEmailLength"
  />

  <Gap style="height: 12px" />

  <PasswordField
    label="Password"
    v-model="password"
    name="password"
    autocomplete="current-password"
  />

  <Gap style="height: 16px" />

  <Checkbox
    label="Remember email"
    v-model="rememberEmail"
  />

  <Gap style="height: 16px" />

  <DeepBtn
    label="Login"
    type="submit"
    color="primary"
    style="width: 100%; font-size: 16px; padding: 14px 0px"
    delay
    @click="onSubmit()"
  />

  <Gap style="height: 16px" />

  <div style="text-align: center">
    Not registered yet?

    <router-link :to="{ name: 'register', query: $route.query }">
      Sign up
    </router-link>
  </div>

  <Gap style="height: 24px" />

  <details
    style="text-align: center; cursor: default; user-select: none"
    :open="additionalOptionsOpen"
    @toggle="additionalOptionsOpen = ($event.target as HTMLDetailsElement).open"
  >
    <summary style="display: list-item">Additional options</summary>

    <Gap style="height: 12px" />

    <div>
      <Checkbox
        label="Remember session"
        v-model="rememberSession"
      />

      <q-icon
        name="mdi-information"
        size="17px"
        style="margin-left: 6px; margin-top: 1px"
      >
        <q-tooltip
          anchor="top middle"
          self="bottom middle"
          transition-show="jump-up"
          transition-hide="jump-down"
          max-width="233px"
        >
          This option is convenient, but reduces the security of your account.
        </q-tooltip>
      </q-icon>
    </div>
  </details>
</template>

<script setup lang="ts">
import { maxEmailLength, w3cEmailRegex } from '@stdlib/misc';
import { appStorages } from 'src/core/app-storages';
import { enterDemo } from 'src/features/auth/demo';
import { logInWithPassword } from 'src/features/auth/password-login';
import Checkbox from 'src/shared/components/Checkbox.vue';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import Gap from 'src/shared/components/Gap.vue';
import PasswordField from 'src/shared/components/PasswordField.vue';
import TextField from 'src/shared/components/TextField.vue';
import { handleError } from 'src/shared/utils/misc';
import type { Ref } from 'vue';
import { inject, onMounted, ref, watch } from 'vue';

// Email

const email = inject('email') as Ref<string>;
const rememberEmail = ref(false);

watch([email, rememberEmail], () => {
  if (rememberEmail.value) {
    if (w3cEmailRegex.test(email.value)) {
      appStorages.local.setItem('email', email.value);
    } else {
      appStorages.local.setItem('email', '');
    }
  } else {
    appStorages.local.removeItem('email');
  }
});

onMounted(() => {
  rememberEmail.value = appStorages.local.getItem('email') != null;
});

// Additional options

const additionalOptionsOpen = ref(true);
const rememberSession = inject('rememberSession') as Ref<boolean>;

onMounted(() => {
  rememberSession.value =
    appStorages.local.getItem('rememberSession') === 'true';
});

watch(rememberSession, () => {
  appStorages.local.setItem('rememberSession', String(rememberSession.value));
});

// Login

const authType = inject('authType') as Ref<string>;
const password = inject('password') as Ref<string>;

async function onSubmit() {
  try {
    if (email.value === 'demo') {
      await enterDemo();
      return;
    }

    if (!w3cEmailRegex.test(email.value)) {
      throw new Error('Invalid email.');
    }

    if (password.value.length === 0) {
      throw new Error('Empty password.');
    }

    await logInWithPassword({
      email: email.value,
      password: password.value,
      rememberSession: rememberSession.value,
    });
  } catch (error: any) {
    if (
      error.message === 'Requires two-factor authentication.' &&
      authType.value === 'standard'
    ) {
      authType.value = 'authenticator';
    } else {
      handleError(error);
    }
  }
}
</script>
