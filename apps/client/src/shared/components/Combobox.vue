<template>
  <q-select
    ref="combobox"
    :model-value="modelValue"
    @input-value="
      (event: any) => {
        if (event !== modelValue) {
          $emit('update:model-value', event);
        }
      }
    "
    filled
    dense
    use-input
    fill-input
    emit-value
    hide-selected
  >
    <template #option="scope">
      <q-item
        v-bind="scope.itemProps"
        @click="combobox.updateInputValue(scope.opt.value)"
      >
        <slot
          name="item"
          v-bind="scope"
        >
          <ListItemSection>{{ scope.opt.label }}</ListItemSection>
        </slot>
      </q-item>
    </template>
  </q-select>
</template>

<script lang="ts">
import type { QSelectProps } from 'quasar';

export interface ComboboxProps extends /* @vue-ignore */ QSelectProps {
  modelValue: unknown;
}
</script>

<script setup lang="ts">
import ListItemSection from 'src/shared/components/list/ListItemSection.vue';
import { ref } from 'vue';
defineProps<ComboboxProps>();

const combobox = ref();
</script>
