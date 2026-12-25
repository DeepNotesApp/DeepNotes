<template>
  <div class="max-w-90">
    <FormSection
      v-if="authStore().loggedIn && !isPersonal"
      title="Names"
    >
      <TextField
        label="Group name"
        help="This value is encrypted, unreadable to the server."
        :model-value="groupNames()(groupId).get().text"
        :maxlength="maxGroupNameLength"
        :readonly="!canEditSettings"
        @update:model-value="groupNames()(groupId).set($event)"
      />

      <TextField
        v-if="isMember"
        label="Your name in this group"
        help="This value is encrypted, unreadable to the server."
        :model-value="groupMemberNames()(memberKey).get().text"
        :maxlength="maxNameLength"
        @update:model-value="groupMemberNames()(memberKey).set($event)"
      />
    </FormSection>

    <FormSection title="Group">
      <TextField
        label="Group ID"
        :model-value="groupId"
        readonly
        copyable
      />

      <TextField
        v-if="isMember"
        label="Distributor's public key"
        :model-value="distributorsPublicKeyring"
        readonly
        copyable
      />

      <div>
        <Button
          variant="outline"
          @click="goToMainPage"
        >
          Go to main page
        </Button>
      </div>
    </FormSection>

    <FormSection
      v-if="canEditSettings && !isPersonal"
      title="Privacy"
    >
      <JoinRequestsSwitch />

      <PublicSwitch />
    </FormSection>

    <FormSection
      v-if="canEditSettings"
      title="Security"
    >
      <div class="flex flex-wrap gap-2">
        <template v-if="!isPersonal">
          <template
            v-if="
              appRuntime.realtime.globalCtx.hget(
                'group',
                groupId,
                'is-password-protected',
              )
            "
          >
            <ChangePasswordBtn />

            <DisablePasswordProtectionBtn />
          </template>

          <EnablePasswordProtectionBtn v-else />
        </template>

        <RotateGroupKeys />
      </div>
    </FormSection>

    <FormSection
      v-if="canEditSettings && !isPersonal"
      title="Delete group"
      danger
    >
      <div class="text-sm text-muted-foreground">
        Its pages go with it, for every member.
      </div>

      <div>
        <DeleteGroupBtn />
      </div>
    </FormSection>
  </div>
</template>

<script setup lang="ts">
import { maxGroupNameLength, maxNameLength, rolesMap } from '@deeplib/misc';
import { bytesToBase64 } from '@stdlib/base64';
import { createSymmetricKeyring } from '@stdlib/crypto';
import { appRuntime } from 'src/core/app-runtime-state';
import { groupMemberNames } from 'src/core/computed/graph';
import { groupNames } from 'src/core/computed/graph';
import type { RealtimeContext } from 'src/core/realtime/context';
import { authStore } from 'src/core/stores';
import { userSession } from 'src/core/user-session';
import { usePages } from 'src/features/pages/use-pages';
import Button from 'src/shared/ui/button/Button.vue';
import type Dialog from 'src/shared/ui/dialog/Dialog.vue';
import FormSection from 'src/shared/ui/form/FormSection.vue';
import TextField from 'src/shared/ui/form/TextField.vue';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { isCtrlDown } from 'src/shared/utils/misc';
import type { Ref } from 'vue';
import { computed } from 'vue';

import DeleteGroupBtn from './DeleteGroupBtn.vue';
import JoinRequestsSwitch from './Privacy/JoinRequestsSwitch.vue';
import PublicSwitch from './Privacy/PublicSwitch.vue';
import ChangePasswordBtn from './Protection/ChangePasswordBtn.vue';
import DisablePasswordProtectionBtn from './Protection/DisablePasswordProtectionBtn.vue';
import EnablePasswordProtectionBtn from './Protection/EnablePasswordProtectionBtn.vue';
import RotateGroupKeys from './RotateGroupKeys.vue';

const pages = usePages();

const dialog = injectStrict<Ref<InstanceType<typeof Dialog>>>('dialog');

const groupId = injectStrict<string>('groupId');

const realtimeCtx = injectStrict<RealtimeContext>('realtimeCtx');

const distributorsPublicKeyring = computed(() => {
  const encryptedAccessKeyringBytes = realtimeCtx.hget(
    'group-member',
    `${groupId}:${authStore().userId}`,
    'encrypted-access-keyring',
  );

  if (encryptedAccessKeyringBytes == null) {
    return '';
  }

  const encryptedAccessKeyring = createSymmetricKeyring(
    encryptedAccessKeyringBytes,
  );

  return bytesToBase64(encryptedAccessKeyring.content.slice(0, 32));
});

const memberKey = `${groupId}:${authStore().userId}`;

const isPersonal = computed(() => groupId === userSession.personalGroupId);

const isMember = computed(() =>
  realtimeCtx.hget('group-member', memberKey, 'exists'),
);

const canEditSettings = computed(
  () =>
    rolesMap()[realtimeCtx.hget('group-member', memberKey, 'role')]?.permissions
      .editGroupSettings,
);

async function goToMainPage(event: MouseEvent) {
  await pages.goToGroup(groupId, { openInNewTab: isCtrlDown(event) });

  dialog.value.ok();
}
</script>
