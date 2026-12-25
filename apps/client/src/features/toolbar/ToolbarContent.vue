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
        <Separator
          v-if="groupIndex > 0"
          orientation="vertical"
          class="mx-[7px] my-2 self-stretch data-[orientation=vertical]:h-auto"
        />

        <template
          v-for="subgroupIndex in numSubgroups"
          :key="subgroupIndex"
        >
          <Separator
            v-if="subgroupIndex > 1"
            orientation="vertical"
            class="mx-[7px] my-2 self-stretch data-[orientation=vertical]:h-auto"
          />

          <template
            v-for="(button, buttonIndex) in toolbarGroups[groupIndex].subgroups[
              subgroupIndex - 1
            ]"
            :key="buttonIndex"
          >
            <ToolbarBtn
              :tooltip="button.tooltip"
              :icon="button.icon"
              :disable="button.disable?.(page)"
              @click="button.click?.(page)"
            />
          </template>
        </template>

        <template
          v-if="numSubgroups < toolbarGroups[groupIndex].subgroups.length"
        >
          <Separator
            v-if="numSubgroups > 0"
            orientation="vertical"
            class="mx-[7px] my-2 self-stretch data-[orientation=vertical]:h-auto"
          />

          <Menu
            align="center"
            :offset="6"
            class="flex items-center"
          >
            <template #trigger>
              <ToolbarBtn
                :tooltip="toolbarGroups[groupIndex].tooltip"
                :icon="toolbarGroups[groupIndex].icon"
              />
            </template>

            <template
              v-for="subgroupIndex in toolbarGroups[groupIndex].subgroups
                .length - numSubgroups"
              :key="subgroupIndex"
            >
              <Separator
                v-if="subgroupIndex > 1"
                orientation="vertical"
                class="m-0 self-stretch data-[orientation=vertical]:h-auto"
              />

              <template
                v-for="(button, buttonIndex) in toolbarGroups[groupIndex]
                  .subgroups[numSubgroups + subgroupIndex - 1]"
                :key="buttonIndex"
              >
                <ToolbarBtn
                  :tooltip="button.tooltip"
                  :icon="button.icon"
                  :disable="button.disable?.(page)"
                  @click="button.click?.(page)"
                />
              </template>
            </template>
          </Menu>
        </template>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Page } from 'src/features/canvas/page';
import ToolbarBtn from 'src/shared/components/ToolbarBtn.vue';
import { Menu } from 'src/shared/ui/menu';
import { Separator } from 'src/shared/ui/separator';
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
</style>
