<template>
  <q-page>
    <ResponsiveContainer style="padding: 180px 0; text-align: center">
      <template v-if="registeredEmail != null">
        <div style="font-size: 16px">
          We've sent a verification link to<br />
          <span style="color: var(--link)">{{ registeredEmail }}</span
          >.<br />
          Check your email to proceed.
        </div>

        <Gap style="height: 24px" />

        <DeepBtn
          :label="`Resend verification email${
            secondsRemaining > 0 ? ` (${secondsRemaining}s)` : ''
          }`"
          color="primary"
          style="font-size: 16px; padding: 10px 22px"
          @click="resendVerificationEmail()"
          :disabled="secondsRemaining > 0"
        />

        <Gap style="height: 64px" />

        <DeepBtn
          label="Go to login"
          color="primary"
          style="padding: 10px 22px"
          :to="{ name: 'login' }"
        />
      </template>
    </ResponsiveContainer>
  </q-page>
</template>

<script setup lang="ts">
import { useIntervalFn } from '@vueuse/core';
import { appStorages } from 'src/core/app-storages';
import { trpcClient } from 'src/core/trpc';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import Gap from 'src/shared/components/Gap.vue';
import ResponsiveContainer from 'src/shared/components/ResponsiveContainer.vue';
import { $quasar } from 'src/shared/utils/helpers';
import { handleError } from 'src/shared/utils/misc';
import { useMeta } from 'src/shared/utils/use-meta';
import { ref } from 'vue';

// None while the server renders this page
const registeredEmail = appStorages.isAvailable
  ? appStorages.session.getItem('email')
  : null;

useMeta(() => ({
  title: 'Finish registration - DeepNotes',
}));

const secondsRemaining = ref(60);

useIntervalFn(() => {
  secondsRemaining.value--;
}, 1000);

async function resendVerificationEmail() {
  try {
    const email = registeredEmail;

    if (email == null) {
      throw new Error(
        'Your registration session was lost. Please register again.',
      );
    }

    await trpcClient.users.account.resendVerificationEmail.mutate({ email });

    $quasar().notify({
      message: 'Verification email resent.',
      type: 'positive',
    });

    secondsRemaining.value = 60;
  } catch (error) {
    handleError(error);
  }
}
</script>
