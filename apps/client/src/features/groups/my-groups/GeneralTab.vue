<template>
  <div class="flex flex-col flex-nowrap!">
    <div>
      Default group display name

      <q-icon
        name="mdi-information"
        size="15px"
        style="margin-top: -1px; opacity: 0.9"
      >
        <q-tooltip
          anchor="top middle"
          self="bottom middle"
          transition-show="jump-up"
          transition-hide="jump-down"
          max-width="230px"
        >
          Optional. Display names are only used inside groups: this is the name
          suggested when you create or join one. Elsewhere, your email is shown.
          This value is encrypted, unreadable to the server.
        </q-tooltip>
      </q-icon>
    </div>

    <Gap class="h-2.5" />

    <TextField
      :model-value="selfUserName().get()"
      @update:model-value="selfUserName().set($event as string)"
      filled
      dense
      style="max-width: 300px"
      :maxlength="maxNameLength"
    />

    <Gap class="h-6" />

    <Separator />

    <Gap class="h-5" />

    <div>User infos</div>

    <Gap class="h-2.5" />

    <TextField
      label="User ID"
      :model-value="authStore().userId"
      dense
      style="max-width: 300px"
      readonly
      copy-btn
    />

    <Gap class="h-4" />

    <TextField
      label="User public key"
      :model-value="bytesToBase64(userSession.keyPair.publicKey.value)"
      dense
      style="max-width: 300px"
      readonly
      copy-btn
    />
  </div>
</template>

<script setup lang="ts">
import { maxNameLength } from '@deeplib/misc';
import { bytesToBase64 } from '@stdlib/base64';
import { selfUserName } from 'src/core/self-user-name';
import { authStore } from 'src/core/stores';
import { userSession } from 'src/core/user-session';
import Gap from 'src/shared/components/Gap.vue';
import TextField from 'src/shared/components/TextField.vue';
import { Separator } from 'src/shared/ui/separator';
</script>
