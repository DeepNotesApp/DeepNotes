<template>
  <div style="font-weight: bold; font-size: 19px; max-width: 240px">
    {{ groupNames()(groupId).get().text }}
  </div>

  <Gap style="height: 8px" />

  <div>This group is password protected.</div>

  <Gap style="height: 12px" />

  <q-form style="display: flex; flex-direction: column; width: 240px">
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
      style="
        position: absolute;
        opacity: 0;
        width: 0;
        height: 0;
        padding: 0;
        border: 0;
      "
    />

    <PasswordField
      placeholder="Password"
      name="group-password"
      autocomplete="current-password"
      v-model="password"
    />

    <Gap style="height: 16px" />

    <DeepBtn
      label="Enter"
      type="submit"
      color="primary"
      style="font-size: 16px"
      delay
      @click.prevent="onEnterPassword()"
    />
  </q-form>
</template>

<script setup lang="ts">
import { groupNames } from 'src/core/computed/graph';
import { unlockGroupContentKeyring } from 'src/core/crypto';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import Gap from 'src/shared/components/Gap.vue';
import PasswordField from 'src/shared/components/PasswordField.vue';
import { $quasar } from 'src/shared/utils/helpers';
import { mainLogger } from 'src/shared/utils/logger';
import { ref } from 'vue';

const props = defineProps<{ groupId: string }>();

const password = ref('');

async function onEnterPassword() {
  try {
    await unlockGroupContentKeyring(props.groupId, password.value);
  } catch (error) {
    $quasar().notify({
      message: 'Incorrect password.',
      type: 'negative',
    });

    mainLogger.error(error);
  }
}
</script>
