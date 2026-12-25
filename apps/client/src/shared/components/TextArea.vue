<template>
  <div class="grid gap-1">
    <textarea
      ref="areaRef"
      v-bind="areaAttrs"
      :value="modelValue"
      :maxlength="maxlength"
      :class="
        cn(
          fieldClasses,
          'block resize-none px-3 py-2 text-sm',
          $attrs.class as string,
        )
      "
      @input="onInput"
    ></textarea>

    <div
      v-if="counter && maxlength != null"
      class="text-right text-xs text-muted-foreground"
    >
      {{ modelValue.length }} / {{ maxlength }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { fieldClasses } from 'src/shared/ui/input/classes';
import { cn } from 'src/shared/ui/utils';
import { computed, nextTick, onMounted, ref, useAttrs, watch } from 'vue';

// Several lines of text, as tall as what is written in it (within the
// `min-height` and `max-height` of its style). Attributes go to the <textarea>.
defineOptions({ inheritAttrs: false });

const props = defineProps<{
  modelValue: string;
  maxlength?: number;
  /** Says how much of `maxlength` is used */
  counter?: boolean;
}>();

const emit = defineEmits<{ 'update:modelValue': [value: string] }>();

const attrs = useAttrs();
const areaAttrs = computed(() => {
  const { class: _class, ...rest } = attrs;

  return rest;
});

const areaRef = ref<HTMLTextAreaElement>();

function onInput(event: Event) {
  emit('update:modelValue', (event.target as HTMLTextAreaElement).value);
}

function fit() {
  const area = areaRef.value;

  if (area != null) {
    area.style.height = 'auto';
    // The border is not part of the scroll height
    area.style.height = `${area.scrollHeight + 2}px`;
  }
}

onMounted(fit);
watch(
  () => props.modelValue,
  async () => (await nextTick(), fit()),
);

defineExpose({ focus: () => areaRef.value?.focus() });
</script>
