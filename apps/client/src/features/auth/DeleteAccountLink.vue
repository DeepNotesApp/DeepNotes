<template>
  <AuthLayout :title="done ? texts.doneTitle : texts.title">
    <div
      class="grid gap-5 text-center"
      aria-live="polite"
    >
      <div class="leading-relaxed">{{ done || texts.question }}</div>

      <template v-if="!done">
        <Alert
          v-if="error"
          variant="destructive"
          role="alert"
        >
          {{ error }}
        </Alert>

        <!-- A button, never on load: mail programs open links by themselves -->
        <Button
          :variant="confirming ? 'destructive' : 'default'"
          class="h-11 w-full"
          :disabled="busy"
          @click="submit()"
        >
          {{ texts.button }}
        </Button>
      </template>
    </div>

    <template #footer>
      <router-link
        :to="{ name: 'home' }"
        class="font-medium"
      >
        Go home
      </router-link>
    </template>
  </AuthLayout>
</template>

<script setup lang="ts">
import { isNanoID } from '@stdlib/misc';
import { trpcClient } from 'src/core/trpc';
import AuthLayout from 'src/features/auth/ui/AuthLayout.vue';
import { useSubmit } from 'src/features/auth/use-submit';
import Alert from 'src/shared/ui/alert/Alert.vue';
import Button from 'src/shared/ui/button/Button.vue';
import { route } from 'src/shared/utils/helpers';
import { useMeta } from 'src/shared/utils/use-meta';
import { computed, ref } from 'vue';

// Where the links of the two deletion mails lead: one confirms, one cancels

const confirming = computed(
  () => route().value.name === 'delete-account/confirm',
);

const texts = computed(() =>
  confirming.value
    ? {
        title: 'Delete your account?',
        question:
          'All your notes will be deleted, and any subscription will end. We keep the account for a few days first, and mail you a link to cancel.',
        button: 'Delete my account',
        doneTitle: 'Deletion confirmed',
      }
    : {
        title: 'Keep your account?',
        question:
          'This cancels the deletion. Your account and notes stay as they are.',
        button: 'Keep my account',
        doneTitle: 'Your account stays',
      },
);

useMeta(() => ({
  title: `${texts.value.title} - DeepNotes`,
}));

const done = ref('');

const { busy, error, submit } = useSubmit(async () => {
  // After the '#', so that no server is sent it
  const code = route().value.hash.slice(1);

  if (!isNanoID(code)) {
    throw new Error('This link is incomplete. Open it again from the mail.');
  }

  if (confirming.value) {
    const { deleteAt } =
      await trpcClient.users.account.deletionByMail.confirm.mutate({ code });

    done.value = `Your account will be deleted on ${new Date(
      deleteAt,
    ).toLocaleString('en', {
      dateStyle: 'long',
      timeStyle: 'short',
    })}. Using it before then cancels the deletion, so close DeepNotes wherever you are still logged in. We've mailed you a link to cancel.`;
  } else {
    await trpcClient.users.account.deletionByMail.cancel.mutate({ code });

    done.value =
      "The deletion was cancelled. If you didn't ask for it, change the password of your mailbox: someone may be reading it.";
  }
});
</script>
