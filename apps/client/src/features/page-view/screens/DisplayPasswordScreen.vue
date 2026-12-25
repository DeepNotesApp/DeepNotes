<template>
  <div
    class="max-w-60 font-bold"
    style="font-size: 19px"
  >
    {{ groupNames()(groupId).get().text }}
  </div>

  <Gap class="h-2" />

  <div>This group is password protected.</div>

  <Gap class="h-3" />

  <form
    @submit.prevent
    style="display: flex; flex-direction: column; width: 240px"
  >
    <!-- A group-specific username keeps managers from filling the account
         password here, or overwriting it with the group password -->
    <input
      type="text"
      name="username"
      autocomplete="username"
      tabindex="-1"
      aria-hidden="true"
      readonly
      :value="`Group: ${groupNames()(groupId).get().text}`"
      class="absolute h-0 w-0 border-0 p-0 opacity-0"
    />

    <PasswordField
      placeholder="Password"
      name="group-password"
      autocomplete="current-password"
      v-model="password"
    />

    <Gap class="h-4" />

    <DeepBtn
      label="Enter"
      type="submit"
      color="primary"
      style="font-size: 16px"
      delay
      @click.prevent="onEnterPassword()"
    />
  </form>
</template>

<script setup lang="ts">
import { groupNames } from 'src/core/computed/graph';
import { unlockGroupContentKeyring } from 'src/core/group-unlock';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import Gap from 'src/shared/components/Gap.vue';
import PasswordField from 'src/shared/components/PasswordField.vue';
import { showToast } from 'src/shared/ui/toast';
import { mainLogger } from 'src/shared/utils/logger';
import { ref } from 'vue';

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
