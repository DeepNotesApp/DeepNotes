<template>
  <!-- The outer box is only measured; the pill is as wide as its buttons -->
  <div
    ref="toolbarRef"
    class="format-toolbar"
  >
    <div
      class="pill"
      data-covers-canvas="top"
    >
      <template
        v-for="(numSubgroups, groupIndex) in toolbarStructure"
        :key="groupIndex"
      >
        <q-separator
          v-if="groupIndex > 0"
          vertical
        />

        <template
          v-for="subgroupIndex in numSubgroups"
          :key="subgroupIndex"
        >
          <q-separator
            v-if="subgroupIndex > 1"
            vertical
          />

          <template
            v-for="(button, buttonIndex) in toolbarGroups[groupIndex].subgroups[
              subgroupIndex - 1
            ]"
            :key="buttonIndex"
          >
            <ToolbarBtn
              v-bind="button"
              :disable="button.disable?.(page)"
              @click="button.click?.(page)"
            />
          </template>
        </template>

        <template
          v-if="numSubgroups < toolbarGroups[groupIndex].subgroups.length"
        >
          <q-separator
            v-if="numSubgroups > 0"
            vertical
          />

          <ToolbarBtn v-bind="toolbarGroups[groupIndex]">
            <q-menu
              class="toolbar-menu"
              :offset="[0, 6]"
              auto-close
            >
              <template
                v-for="subgroupIndex in toolbarGroups[groupIndex].subgroups
                  .length - numSubgroups"
                :key="subgroupIndex"
              >
                <q-separator
                  v-if="subgroupIndex > 1"
                  vertical
                  class="popup"
                />

                <template
                  v-for="(button, buttonIndex) in toolbarGroups[groupIndex]
                    .subgroups[numSubgroups + subgroupIndex - 1]"
                  :key="buttonIndex"
                >
                  <ToolbarBtn
                    v-bind="button"
                    :disable="button.disable?.(page)"
                    @click="button.click?.(page)"
                  />
                </template>
              </template>
            </q-menu>
          </ToolbarBtn>
        </template>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Page } from 'src/features/canvas/page';
import ToolbarBtn from 'src/shared/components/ToolbarBtn.vue';
import { useResizeObserver } from 'src/shared/utils/misc';
import { computed, ref } from 'vue';

import { toolbarGroups } from './toolbar-groups';
import { computeToolbarStructure } from './toolbar-layout';

defineProps<{ page: Page }>();

const toolbarRef = ref<HTMLElement>();
const toolbarWidth = ref(0);

useResizeObserver(
  () => toolbarRef.value,
  (entry) => {
    // Minus the pill's own padding and border
    toolbarWidth.value = entry.contentRect.width - 10;
  },
);

const toolbarStructure = computed(() =>
  computeToolbarStructure(toolbarGroups, toolbarWidth.value),
);
</script>

<style scoped lang="scss">
.format-toolbar {
  position: absolute;
  top: 8px;
  left: 12px;
  right: 12px;
  display: flex;
  justify-content: center;
  pointer-events: none;
}

.pill {
  display: flex;
  align-items: center;
  padding: 3px 4px;
  border: 1px solid var(--border);
  border-radius: calc(var(--radius) + 4px);
  background-color: var(--card);
  pointer-events: auto;
}

.q-separator {
  margin: 8px 7px;
  align-self: stretch;
}
.q-separator.popup {
  margin: 0;
}
</style>

<style>
/* The menu with what did not fit: the buttons in a row, like the bar */
.toolbar-menu {
  display: flex;
  align-items: center;
  padding: 3px 4px;
}
</style>
