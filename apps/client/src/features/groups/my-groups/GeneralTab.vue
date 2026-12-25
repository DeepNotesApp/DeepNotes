<template>
  <div class="max-w-90">
    <FormSection title="Your name in groups">
      <TextField
        label="Default display name"
        help="Optional. Display names are only used inside groups: this is the name suggested when you create or join one. Elsewhere, your email is shown. This value is encrypted, unreadable to the server."
        :model-value="selfUserName().get()"
        :maxlength="maxNameLength"
        @update:model-value="selfUserName().set($event)"
      />
    </FormSection>

    <FormSection title="Your account">
      <TextField
        label="User ID"
        :model-value="authStore().userId"
        readonly
        copyable
      />

      <TextField
        label="Public key"
        :model-value="bytesToBase64(userSession.keyPair.publicKey.value)"
        readonly
        copyable
      />
    </FormSection>
  </div>
</template>

<script setup lang="ts">
import { maxNameLength } from '@deeplib/misc';
import { bytesToBase64 } from '@stdlib/base64';
import { selfUserName } from 'src/core/self-user-name';
import { authStore } from 'src/core/stores';
import { userSession } from 'src/core/user-session';
import FormSection from 'src/shared/ui/form/FormSection.vue';
import TextField from 'src/shared/ui/form/TextField.vue';
</script>
