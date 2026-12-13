<template>
  <div>{{ page.errorMessage }}</div>

  <Gap style="height: 12px" />

  <DeepBtn
    label="Reload"
    color="primary"
    @click="reload"
  />
</template>

<script setup lang="ts">
import type { Page } from 'src/features/canvas/page';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import Gap from 'src/shared/components/Gap.vue';
import { injectStrict } from 'src/shared/utils/inject-strict';

const page = injectStrict<Page>('page');

const reload = () => window.location.reload();
</script>
