<template>
  <Button
    type="submit"
    class="h-11 w-full"
    :disabled="busy"
    :aria-busy="busy"
  >
    <LoaderCircle
      v-if="busy"
      class="animate-spin"
      :size="16"
      aria-hidden="true"
    />

    <slot></slot>
  </Button>
</template>

<script setup lang="ts">
import { LoaderCircle } from '@lucide/vue';
import Button from 'src/shared/ui/button/Button.vue';

defineProps<{ busy: boolean }>();
</script>
