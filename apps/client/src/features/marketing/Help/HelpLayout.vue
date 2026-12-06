<template>
  <q-page>
    <ResponsiveContainer>
      <Gap style="height: 96px" />

      <router-link
        class="back-link"
        :to="{ name: 'help' }"
      >
        ← Back to help
      </router-link>

      <Gap style="height: 40px" />

      <div class="prose">
        <router-view />
      </div>

      <Gap style="height: 170px" />
    </ResponsiveContainer>
  </q-page>
</template>

<script setup lang="ts">
import Gap from 'src/shared/components/Gap.vue';
import ResponsiveContainer from 'src/shared/components/ResponsiveContainer.vue';
import { useMeta } from 'src/shared/utils/use-meta';
useMeta(() => ({
  title: 'How to create a group? - Help - DeepNotes',
}));
</script>

<style scoped>
.back-link {
  color: var(--muted-foreground);
  font-size: 14px;
  font-weight: 500;
}
.back-link:hover {
  color: var(--foreground);
}
</style>
