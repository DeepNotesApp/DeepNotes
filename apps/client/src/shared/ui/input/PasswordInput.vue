<template>
  <div class="relative">
    <Input
      v-model="model"
      v-bind="$attrs"
      :type="visible ? 'text' : 'password'"
      class="pr-11"
      autocapitalize="off"
      autocorrect="off"
      spellcheck="false"
    />

    <button
      type="button"
      class="absolute inset-y-0 right-0 grid w-11 cursor-pointer place-items-center rounded-md border-0 bg-transparent p-0 text-muted-foreground hover:text-foreground"
      :aria-label="visible ? 'Hide password' : 'Show password'"
      :aria-pressed="visible"
      @click="visible = !visible"
    >
      <component
        :is="visible ? EyeOff : Eye"
        :size="18"
        :stroke-width="1.75"
        aria-hidden="true"
      />
    </button>
  </div>
</template>

<script setup lang="ts">
import { Eye, EyeOff } from '@lucide/vue';
import { ref } from 'vue';

import Input from './Input.vue';

defineOptions({ inheritAttrs: false });

const model = defineModel<string>({ required: true });

const visible = ref(false);
</script>
