<template>
  <AuthLayout
    :title="HEADINGS[step].title"
    :subtitle="HEADINGS[step].subtitle"
  >
    <Standard v-if="step === 'standard'" />
    <Authenticator v-else-if="step === 'authenticator'" />
    <Recovery v-else />

    <template
      v-if="step === 'standard'"
      #footer
    >
      Not registered yet?
      <router-link
        :to="{ name: 'register', query: $route.query }"
        class="font-medium"
      >
        Sign up
      </router-link>

      <div class="mt-3">
        Forgot your password? It can't be reset, but you can
        <router-link
          :to="{ name: 'delete-account' }"
          class="font-medium"
        >
          delete your account
        </router-link>
        and start again.
      </div>
    </template>
  </AuthLayout>
</template>

<script setup lang="ts">
import { appStorages } from 'src/core/app-storages';
import AuthLayout from 'src/features/auth/ui/AuthLayout.vue';
import { useMeta } from 'src/shared/utils/use-meta';
import { onMounted, provide, ref } from 'vue';

import Authenticator from './Authenticator.vue';
import { loginFormKey, type LoginStep } from './login-form';
import Recovery from './Recovery.vue';
import Standard from './Standard.vue';

useMeta(() => ({
  title: 'Log in - DeepNotes',
  meta: {
    description: {
      name: 'description',
      content:
        'Log in to DeepNotes, the open-source, end-to-end encrypted infinite canvas for notes.',
    },
  },
}));

const HEADINGS: Record<LoginStep, { title: string; subtitle: string }> = {
  standard: {
    title: 'Welcome back',
    subtitle: 'Log in to open your notes.',
  },
  authenticator: {
    title: 'Two-factor authentication',
    subtitle: 'Enter the code from your authenticator app.',
  },
  recovery: {
    title: 'Use a recovery code',
    subtitle: 'The code stops working after you log in with it.',
  },
};

const step = ref<LoginStep>('standard');
const email = ref('');
const password = ref('');
const rememberSession = ref(false);

provide(loginFormKey, { step, email, password, rememberSession });

onMounted(() => {
  // Remembered at an earlier login, or just registered with
  email.value =
    appStorages.local.getItem('email') ??
    appStorages.session.getItem('email') ??
    '';
});
</script>
