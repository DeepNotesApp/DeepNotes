<template>
  <q-page>
    <ResponsiveContainer
      class="flex max-w-175 flex-col flex-nowrap! items-center"
    >
      <Gap class="h-32" />

      <div
        class="max-w-112.5 text-center font-bold"
        style="font-size: 40px"
      >
        Thanks for choosing the Pro Plan!
      </div>

      <Gap class="h-12" />

      Enjoy unlimited pages, collaborative groups, and version history for your
      notes!<br />

      <br />

      You can close this page and go back to the app.

      <Gap class="h-40" />
    </ResponsiveContainer>
  </q-page>
</template>

<script setup lang="ts">
import Gap from 'src/shared/components/Gap.vue';
import ResponsiveContainer from 'src/shared/components/ResponsiveContainer.vue';
import { useMeta } from 'src/shared/utils/use-meta';
useMeta(() => ({
  title: 'Thanks for choosing the Pro Plan! - DeepNotes',
}));
</script>
