<template>
  <q-btn
    type="a"
    dense
    flat
    :round="false"
    class="toolbar-btn"
    :class="{ active }"
    :aria-label="label"
    :icon="icon"
  >
    <slot></slot>

    <q-tooltip
      v-if="tooltip != null"
      anchor="bottom middle"
      self="top middle"
      :offset="[0, 6]"
      style="text-align: center"
    >
      <div
        v-for="(line, index) in tooltip.split('\n')"
        :key="index"
      >
        {{ line }}
      </div>
    </q-tooltip>
  </q-btn>
</template>

<script setup lang="ts">
import type { QBtnProps } from 'quasar';
import { computed } from 'vue';

// The one icon button of the interface chrome: always 32px, icon 18px.
// (`round` and `iconSize` are gone on purpose: sizes were tuned per icon
// and that is what made some icons look bigger than others.)
interface Props extends /* @vue-ignore */ QBtnProps {
  icon: string;
  tooltip?: string;
  // Pressed look, for a toggle that is on
  active?: boolean;
}

const props = defineProps<Props>();

const label = computed(() => props.tooltip?.split('\n')[0]);
</script>

<style scoped>
.toolbar-btn {
  flex: none;
  width: 32px;
  min-width: 32px;
  height: 32px;
  min-height: 32px;
  padding: 0;
  color: var(--foreground);
}
.toolbar-btn.active {
  background-color: var(--hover-strong);
}
.toolbar-btn.disabled {
  opacity: 0.35 !important;
}
</style>
