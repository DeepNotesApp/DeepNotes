<template>
  <label class="flex cursor-pointer items-center gap-2 text-sm select-none">
    <input
      v-model="model"
      type="radio"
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
