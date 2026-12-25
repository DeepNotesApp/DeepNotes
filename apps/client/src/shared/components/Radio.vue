<template>
  <label class="inline-flex cursor-pointer items-center gap-2 select-none">
    <input
      v-model="model"
      type="radio"
      class="m-0 size-4 flex-none cursor-[inherit] accent-primary"
      :name="name"
      :value="value"
    />

    {{ label }}
  </label>
</template>

<script setup lang="ts">
const model = defineModel<string>({ required: true });

defineProps<{
  /** The same for all the choices of one question */
  name: string;
  value: string;
  label: string;
}>();
</script>
