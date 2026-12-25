<template>
  <ResponsiveContainer
    class="flex max-w-175 flex-col items-center gap-6 py-32 text-center"
  >
    <h1 class="display-title">Thanks for choosing the Pro plan!</h1>

    <div class="text-base text-muted-foreground">
      Enjoy unlimited pages, collaborative groups and version history for your
      notes.
    </div>

    <Button href="/pages">Go to pages</Button>
  </ResponsiveContainer>
</template>

<script setup lang="ts">
import ResponsiveContainer from 'src/shared/components/ResponsiveContainer.vue';
import Button from 'src/shared/ui/button/Button.vue';
import { useMeta } from 'src/shared/utils/use-meta';
useMeta(() => ({
  title: 'Thanks for choosing the Pro Plan! - DeepNotes',
}));
</script>
