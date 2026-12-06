<template>
  <q-menu
    ref="menu"
    :model-value="true"
    :anchor="
      (basis === 'left' ? `center ${flippedPos}` : `${pos} middle`) as any
    "
    :self="(basis === 'left' ? `center ${pos}` : `${flippedPos} middle`) as any"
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
          v-if="pages.react.tutorialStep > 1"
          href="javascript:undefined"
          style="
            color: var(--primary-foreground);
            text-decoration: underline;
            font-size: 12px;
          "
          @click="
            pages.react.tutorialStep = Math.max(1, pages.react.tutorialStep - 1)
          "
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
          @click="pages.react.tutorialStep++"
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
import { QMenu } from 'quasar';
import { usePages } from 'src/features/pages/use-pages';
import Gap from 'src/shared/components/Gap.vue';
import Indicator from 'src/shared/components/Indicator.vue';
import type { CSSPosition } from 'src/shared/utils/position';
import { flipPos, posToBasis } from 'src/shared/utils/position';
import { computed, ref } from 'vue';

const pages = usePages();

const props = defineProps<{
  pos: CSSPosition;
}>();

const basis = computed(() => posToBasis(props.pos));
const flippedPos = computed(() => flipPos(props.pos));

const menu = ref<QMenu>();

defineExpose({
  updatePosition() {
    menu.value?.updatePosition();
  },
});
</script>
