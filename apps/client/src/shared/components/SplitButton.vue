<template>
  <div
    class="split-btn"
    :class="{ disabled: disable }"
  >
    <button
      type="button"
      class="part main"
      :disabled="disable || loading"
      @click="run()"
    >
      <AppIcon
        v-if="icon"
        :name="icon"
      />

      {{ label }}

      <slot name="label"></slot>
    </button>

    <button
      type="button"
      class="part arrow"
      aria-label="More options"
      aria-haspopup="menu"
      :disabled="disable"
    >
      <AppIcon name="mdi-chevron-down" />

      <q-menu
        anchor="bottom right"
        self="top right"
        :offset="[0, 4]"
      >
        <slot></slot>
      </q-menu>
    </button>
  </div>
</template>

<script setup lang="ts">
import AppIcon from 'src/shared/components/AppIcon.vue';
import { handleError } from 'src/shared/utils/misc';
import { ref } from 'vue';
// The accent button with a small second half that opens more choices. One
// rounded shape and one divider: nothing of Quasar's own split button, whose
// two halves are separate buttons that each keep their own corners.
const props = defineProps<{
  label: string;
  icon?: string;
  disable?: boolean;
  // What the main half does. While a promise is pending the button waits, so a
  // double click cannot do it twice. The user is told when it fails.
  action: () => unknown;
}>();

const loading = ref(false);

async function run() {
  loading.value = true;

  try {
    await props.action();
  } catch (error) {
    handleError(error);
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped>
.split-btn {
  display: flex;
  width: 100%;
  height: 32px;
  overflow: hidden;
  border-radius: var(--radius);
  background: var(--primary);
  color: var(--primary-foreground);
}
.split-btn.disabled {
  opacity: 0.5;
}

.part {
  display: flex;
  align-items: center;
  justify-content: center;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
}
.part:hover:not(:disabled) {
  background: rgb(0 0 0 / 0.12);
}
.part:focus-visible {
  outline: 2px solid var(--ring);
  outline-offset: -2px;
}
.part:disabled {
  cursor: default;
}

.main {
  flex: 1;
  gap: 8px;
  min-width: 0;
  padding: 0 12px;
}

.arrow {
  flex: none;
  width: 34px;
  border-left: 1px solid rgb(255 255 255 / 0.3);
}
</style>
