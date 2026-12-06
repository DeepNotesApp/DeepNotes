<template>
  <div style="font-weight: bold; font-size: 19px; max-width: 240px">
    {{ groupNames()(page.knownGroupId).get().text }}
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
      :value="`Group: ${groupNames()(page.knownGroupId).get().text}`"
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
import { cipherContext } from '@deeplib/misc';
import { DataLayer } from '@stdlib/crypto';
import { mainLogger } from 'src/boot/logger.client';
import { groupContentKeyrings } from 'src/core/computed/graph';
import { groupNames } from 'src/core/computed/graph';
import { computeGroupPasswordValues } from 'src/core/crypto';
import { $quasar } from 'src/core/helpers';
import { pagesStore } from 'src/core/stores';
import type { Page } from 'src/features/canvas/page';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import Gap from 'src/shared/components/Gap.vue';
import PasswordField from 'src/shared/components/PasswordField.vue';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { GROUP_CONTENT_KEYRING } from 'src/stores/pages';
import { ref } from 'vue';

const page = injectStrict<Page>('page');

const password = ref('');

async function onEnterPassword() {
  try {
    let groupContentKeyring = await groupContentKeyrings()(
      page.knownGroupId,
    ).getAsync();

    if (groupContentKeyring == null) {
      throw new Error('Group keyring not found.');
    }

    if (groupContentKeyring.topLayer === DataLayer.Symmetric) {
      const groupPasswordValues = await computeGroupPasswordValues(
        page.knownGroupId,
        password.value,
      );

      groupContentKeyring = groupContentKeyring.unwrapSymmetric(
        groupPasswordValues.passwordKey,
        {
          associatedData: cipherContext(
            'GroupContentKeyringPasswordProtection',
            { groupId: page.knownGroupId },
          ),
        },
      );
    }

    pagesStore().dict[`${GROUP_CONTENT_KEYRING}:${page.knownGroupId}`] =
      groupContentKeyring;
  } catch (error) {
    $quasar().notify({
      message: 'Incorrect password.',
      type: 'negative',
    });

    mainLogger.error(error);
  }
}
</script>
