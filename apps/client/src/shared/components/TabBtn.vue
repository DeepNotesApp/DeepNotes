<template>
  <q-item
    clickable
    :active="currentTab === name"
    active-class="bg-secondary text-foreground"
    v-ripple
    @click="$emit('set-tab', name)"
  >
    <q-item-section avatar>
      <AppIcon :name="icon" />
    </q-item-section>
    <q-item-section>{{ name }}</q-item-section>
  </q-item>
</template>

<script setup lang="ts">
import AppIcon from 'src/shared/components/AppIcon.vue';
defineProps<{
  name: string;
  icon: string;
  currentTab: string;
}>();
</script>
