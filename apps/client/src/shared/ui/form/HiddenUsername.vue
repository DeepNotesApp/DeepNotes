<template>
  <input
    type="text"
    name="username"
    autocomplete="username"
    tabindex="-1"
    aria-hidden="true"
    readonly
    :value="value"
    class="absolute size-0 border-0 p-0 opacity-0"
  />
</template>

<script setup lang="ts">
// Tells password managers whose password a form without a username asks for
defineProps<{ value: string | undefined }>();
</script>
