<template>
  <div
    ref="toolbarRef"
    style="flex: 1; width: 0; display: flex; align-items: center"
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

        <ToolbarBtn
          v-bind="toolbarGroups[groupIndex]"
          icon-size="24px"
        >
          <q-menu
            style="padding: 0px 4px"
            :offset="[0, 4]"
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
</template>

<script setup lang="ts">
import { useResizeObserver } from 'src/code/utils/misc';

import { toolbarGroups } from './toolbar-groups';
import { computeToolbarStructure } from './toolbar-layout';

const page = computed(() => internals.pages.react.page);

const toolbarRef = ref<HTMLElement>();
const toolbarWidth = ref(0);

useResizeObserver(
  () => toolbarRef.value!,
  (entry) => {
    toolbarWidth.value = entry.contentRect.width;
  },
);

const toolbarStructure = computed(() =>
  computeToolbarStructure(toolbarGroups, toolbarWidth.value),
);
</script>

<style scoped lang="scss">
.q-separator {
  margin: 6px 7px;
}
.q-separator.popup {
  margin: 0;
}
</style>
