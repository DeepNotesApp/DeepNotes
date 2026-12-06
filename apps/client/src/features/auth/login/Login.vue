<template>
  <q-page>
    <ResponsiveContainer style="padding: 96px 32px">
      <div style="margin: 0px auto; max-width: 320px">
        <h1
          class="display-title"
          style="margin-bottom: 28px; font-size: 1.75rem"
        >
          Log in
        </h1>

        <q-form>
          <Standard v-if="authType === 'standard'" />
          <Authenticator v-else-if="authType === 'authenticator'" />
          <Recovery v-else-if="authType === 'recovery'" />
        </q-form>
      </div>
    </ResponsiveContainer>
  </q-page>
</template>

<script setup lang="ts">
import { appStorages } from 'src/core/app-storages';
import ResponsiveContainer from 'src/shared/components/ResponsiveContainer.vue';
import { useMeta } from 'src/shared/utils/use-meta';
import { onMounted, provide, ref } from 'vue';

import Authenticator from './Authenticator.vue';
import Recovery from './Recovery.vue';
import Standard from './Standard.vue';

useMeta(() => ({
  title: 'Login - DeepNotes',
}));

const authType = ref('standard');
provide('authType', authType);

const email = ref('');
provide('email', email);

const password = ref('');
provide('password', password);

const rememberSession = ref(false);
provide('rememberSession', rememberSession);

onMounted(() => {
  email.value = appStorages.local.getItem('email') ?? '';
});
</script>
