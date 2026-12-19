<template>
  <i
    v-bind="rest"
    :class="cn('align-middle text-lg/none', classes, attrs.class as string)"
    :aria-hidden="rest['aria-label'] == null ? 'true' : undefined"
    :role="rest['aria-label'] == null ? undefined : 'img'"
    :style="size == null ? undefined : { fontSize: size }"
  ></i>
</template>

<script setup lang="ts">
import { cn } from 'src/shared/ui/utils';
import { iconClasses } from 'src/shared/utils/icons';
import { computed, useAttrs } from 'vue';

defineOptions({ inheritAttrs: false });

const props = defineProps<{
  /** `mdi-<name>` (see scripts/icons.map.json) */
  name: string;
  /** A CSS length; the default is 18px */
  size?: string;
}>();

const attrs = useAttrs();
const rest = computed(() => {
  const { class: _class, ...others } = attrs;
  return others;
});

const classes = computed(() => iconClasses(props.name));
</script>
