<template>
  {{ page.errorMessage }}
</template>

<script setup lang="ts">
import type { Page } from 'src/features/canvas/page';
import { injectStrict } from 'src/shared/utils/inject-strict';

const page = injectStrict<Page>('page');
</script>
