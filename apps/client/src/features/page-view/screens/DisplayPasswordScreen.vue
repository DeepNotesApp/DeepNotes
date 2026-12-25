<template>
  <ScreenMessage :title="groupNames()(groupId).get().text">
    This group is password protected.

    <template #actions>
      <form
        class="grid gap-3"
        @submit.prevent
      >
        <!-- A group-specific username keeps managers from filling the account
             password here, or overwriting it with the group password -->
        <HiddenUsername :value="`Group: ${groupNames()(groupId).get().text}`" />

        <PasswordField
          v-model="password"
          placeholder="Password"
          name="group-password"
          autocomplete="current-password"
        />

        <Button
          type="submit"
          delay
          @click="onEnterPassword()"
        >
          Enter
        </Button>
      </form>
    </template>
  </ScreenMessage>
</template>

<script setup lang="ts">
import { groupNames } from 'src/core/computed/graph';
import { unlockGroupContentKeyring } from 'src/core/group-unlock';
import Button from 'src/shared/ui/button/Button.vue';
import HiddenUsername from 'src/shared/ui/form/HiddenUsername.vue';
import PasswordField from 'src/shared/ui/form/PasswordField.vue';
import { showToast } from 'src/shared/ui/toast';
import { mainLogger } from 'src/shared/utils/logger';
import { ref } from 'vue';

import ScreenMessage from './ScreenMessage.vue';

const props = defineProps<{ groupId: string }>();

const password = ref('');

async function onEnterPassword() {
  try {
    await unlockGroupContentKeyring(props.groupId, password.value);
  } catch (error) {
    showToast({
      message: 'Incorrect password.',
      type: 'negative',
    });

    mainLogger.error(error);
  }
}
</script>
