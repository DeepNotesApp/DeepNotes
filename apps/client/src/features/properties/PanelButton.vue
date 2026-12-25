<template>
  <Button
    variant="ghost"
    :icon="icon"
    class="-mx-2 justify-start px-2 font-normal"
    :class="danger ? 'text-destructive' : '[&_.app-icon]:text-muted-foreground'"
  >
    <slot></slot>
  </Button>
</template>

<script setup lang="ts">
import Button from 'src/shared/ui/button/Button.vue';

// An action of the panel. They read as a list: the one main action of a view
// ("Create new page") is the only button with a color.
defineProps<{ icon: string; danger?: boolean }>();
</script>
