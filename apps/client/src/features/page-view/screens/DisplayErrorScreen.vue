<template>
  <ScreenMessage title="This page could not be opened">
    {{ page.errorMessage }}

    <template #actions>
      <Button
        variant="outline"
        @click="reload"
      >
        Reload
      </Button>
    </template>
  </ScreenMessage>
</template>

<script setup lang="ts">
import type { Page } from 'src/features/canvas/page';
import Button from 'src/shared/ui/button/Button.vue';
import { injectStrict } from 'src/shared/utils/inject-strict';

import ScreenMessage from './ScreenMessage.vue';

const page = injectStrict<Page>('page');

const reload = () => window.location.reload();
</script>
