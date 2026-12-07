<template>
  <DeepBtn
    v-if="$q.platform.is.mobile"
    color="secondary"
    style="
      background-color: var(--muted-foreground);

      position: absolute;

      left: 16px;
      bottom: 12px;

      width: 48px;
      height: 48px;

      text-transform: none;
    "
    @pointerdown="onPointerDown"
  >
    Alt

    <q-tooltip
      anchor="top middle"
      self="bottom middle"
      transition-show="jump-up"
      transition-hide="jump-down"
    >
      Alternate function
    </q-tooltip>
  </DeepBtn>
</template>

<script setup lang="ts">
import { listenPointerEvents } from '@stdlib/misc';
import { useQuasar } from 'quasar';
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import { touchModifiers } from 'src/shared/utils/touch-modifiers';

const $q = useQuasar();

function onPointerDown(event: PointerEvent) {
  touchModifiers.alt = true;

  listenPointerEvents(event, {
    up: onPointerUp,
  });
}

function onPointerUp() {
  touchModifiers.alt = false;
}
</script>
