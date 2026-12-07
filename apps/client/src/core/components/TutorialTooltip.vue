<template>
  <q-menu
    ref="menu"
    :model-value="true"
    :anchor="attachment.anchor"
    :self="attachment.self"
    :offset="[basis === 'left' ? 8 : 0, basis === 'top' ? 8 : 0]"
    style="position: relative; overflow: visible"
    persistent
    no-focus
    no-refocus
  >
    <div
      style="
        padding: 8px;
        background-color: var(--primary);
        border-radius: 4px;
        overflow: hidden;
        white-space: nowrap;
      "
    >
      <slot></slot>

      <Gap style="height: 8px" />

      <div style="display: flex">
        <a
          v-if="tutorial.step > 1"
          href="javascript:undefined"
          style="
            color: var(--primary-foreground);
            text-decoration: underline;
            font-size: 12px;
          "
          @click="tutorial.step = Math.max(1, tutorial.step - 1)"
        >
          Previous
        </a>

        <Gap style="flex: 1" />

        <a
          href="javascript:undefined"
          style="
            color: var(--primary-foreground);
            text-decoration: underline;
            font-size: 12px;
          "
          @click="tutorial.step++"
        >
          Next
        </a>
      </div>
    </div>

    <Indicator
      :pos="flippedPos"
      color="primary"
    />
  </q-menu>
</template>

<script setup lang="ts">
import type { QMenuProps } from 'quasar';
import { QMenu } from 'quasar';
import { tutorialStore } from 'src/core/stores';
import Gap from 'src/shared/components/Gap.vue';
import Indicator from 'src/shared/components/Indicator.vue';
import type { CSSPosition } from 'src/shared/utils/position';
import { flipPos, posToBasis } from 'src/shared/utils/position';
import { computed, ref } from 'vue';

const tutorial = tutorialStore();

const props = defineProps<{
  pos: CSSPosition;
}>();

const basis = computed(() => posToBasis(props.pos));

// The tooltip sits on the side `pos` of what it points at
const ATTACHMENTS: Record<
  CSSPosition,
  { anchor: QMenuProps['anchor']; self: QMenuProps['self'] }
> = {
  left: { anchor: 'center right', self: 'center left' },
  right: { anchor: 'center left', self: 'center right' },
  top: { anchor: 'top middle', self: 'bottom middle' },
  bottom: { anchor: 'bottom middle', self: 'top middle' },
};

const attachment = computed(() => ATTACHMENTS[props.pos]);
const flippedPos = computed(() => flipPos(props.pos));

const menu = ref<QMenu>();

defineExpose({
  updatePosition() {
    menu.value?.updatePosition();
  },
});
</script>
