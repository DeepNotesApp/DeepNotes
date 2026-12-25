<template>
  <AuthLayout title="Check your email">
    <div class="grid justify-items-center gap-5 text-center">
      <Mail
        class="text-muted-foreground"
        :size="40"
        :stroke-width="1.5"
        aria-hidden="true"
      />

      <div class="leading-relaxed">
        <template v-if="registeredEmail">
          We've sent a verification link to
          <strong class="block font-semibold wrap-anywhere">
            {{ registeredEmail }}
          </strong>
          Open it to finish creating your account.
        </template>

        <template v-else>
          Open the verification link we sent you to finish creating your
          account.
        </template>
      </div>

      <Alert
        v-if="error"
        variant="destructive"
        role="alert"
        class="w-full"
      >
        {{ error }}
      </Alert>

      <Button
        v-if="registeredEmail"
        variant="outline"
        class="w-full"
        :disabled="secondsRemaining > 0"
        :loading="busy"
        @click="submit()"
      >
        Resend verification email{{
          secondsRemaining > 0 ? ` (${secondsRemaining}s)` : ''
        }}
      </Button>
    </div>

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
import { required } from '@stdlib/misc';
import { useIntervalFn } from '@vueuse/core';
import { appStorages } from 'src/core/app-storages';
import { trpcClient } from 'src/core/trpc';
import AuthLayout from 'src/features/auth/ui/AuthLayout.vue';
import { useSubmit } from 'src/features/auth/use-submit';
import Alert from 'src/shared/ui/alert/Alert.vue';
import Button from 'src/shared/ui/button/Button.vue';
import { showToast } from 'src/shared/ui/toast';
import { useMeta } from 'src/shared/utils/use-meta';
import { onMounted, ref } from 'vue';

useMeta(() => ({
  title: 'Finish registration - DeepNotes',
}));

const registeredEmail = ref<string | null>(null);

// Only the browser knows it: the server renders the page without
onMounted(() => {
  registeredEmail.value = appStorages.session.getItem('email');
});

const secondsRemaining = ref(60);

useIntervalFn(() => {
  secondsRemaining.value = Math.max(0, secondsRemaining.value - 1);
}, 1000);

const { busy, error, submit } = useSubmit(async () => {
  await trpcClient.users.account.resendVerificationEmail.mutate({
    email: required(registeredEmail.value, 'the registered email'),
  });

  showToast({
    message: 'Verification email resent.',
    type: 'positive',
  });

  secondsRemaining.value = 60;
});
</script>
