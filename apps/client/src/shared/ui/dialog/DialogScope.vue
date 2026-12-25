<template>
  <slot></slot>
</template>

<script setup lang="ts">
import { provide } from 'vue';

import { DIALOG_KEY, type DialogController } from './controller';

const props = defineProps<{ controller: DialogController }>();

provide(DIALOG_KEY, props.controller);
</script>
