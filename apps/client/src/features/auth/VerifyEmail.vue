<template>
  <AuthLayout :title="HEADINGS[status]">
    <div
      class="grid justify-items-center gap-5 text-center"
      aria-live="polite"
    >
      <LoaderCircle
        v-if="status === 'pending'"
        class="animate-spin text-muted-foreground"
        :size="40"
        :stroke-width="1.5"
        aria-label="Verifying"
      />

      <template v-else-if="status === 'verified'">
        <CircleCheck
          class="text-success"
          :size="40"
          :stroke-width="1.5"
          aria-hidden="true"
        />

        <div>Your account is ready.</div>

        <Button
          :as="RouterLink"
          class="h-11 w-full"
          :to="{ name: 'login' }"
        >
          Go to log in
        </Button>
      </template>

      <template v-else>
        <CircleX
          class="text-destructive"
          :size="40"
          :stroke-width="1.5"
          aria-hidden="true"
        />

        <div>{{ error }}</div>

        <Button
          :as="RouterLink"
          variant="outline"
          class="h-11 w-full"
          :to="{ name: 'home' }"
        >
          Go home
        </Button>
      </template>
    </div>
  </AuthLayout>
</template>

<script setup lang="ts">
import { CircleCheck, CircleX, LoaderCircle } from '@lucide/vue';
import { trpcClient } from 'src/core/trpc';
import AuthLayout from 'src/features/auth/ui/AuthLayout.vue';
import Button from 'src/shared/ui/button/Button.vue';
import { errorMessage } from 'src/shared/utils/error-message';
import { route } from 'src/shared/utils/helpers';
import { mainLogger } from 'src/shared/utils/logger';
import { useMeta } from 'src/shared/utils/use-meta';
import { onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';

useMeta(() => ({
  title: 'Email verification - DeepNotes',
}));

const HEADINGS = {
  pending: 'Verifying your email',
  verified: 'Email verified',
  failed: 'Verification failed',
};

const status = ref<keyof typeof HEADINGS>('pending');
const error = ref('');

onMounted(async () => {
  try {
    await trpcClient.users.account.verifyEmail.mutate({
      emailVerificationCode: route().value.params.code as string,
    });

    status.value = 'verified';
  } catch (thrown) {
    mainLogger.error(thrown);

    error.value = errorMessage(thrown);
    status.value = 'failed';
  }
});
</script>
