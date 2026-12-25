<template>
  <div
    v-if="result"
    class="text-sm text-muted-foreground compact:text-xs"
  >
    <div
      class="mb-1.5 grid grid-cols-5 gap-1"
      aria-hidden="true"
    >
      <span
        v-for="segment in 5"
        :key="segment"
        class="h-1 rounded-full bg-secondary"
        :style="{
          background: segment <= result.score + 1 ? strength.color : undefined,
        }"
      ></span>
    </div>

    <!-- Only the label is announced: the rest changes on every key -->
    <div aria-live="polite">Password strength: {{ strength.label }}</div>

    <ul
      v-if="result.warning || result.suggestions.length > 0"
      class="mt-1.5 mb-0 pl-4.5"
    >
      <li
        v-if="result.warning"
        class="text-destructive"
      >
        {{ result.warning }}
      </li>
      <li
        v-for="suggestion in result.suggestions"
        :key="suggestion"
      >
        {{ suggestion }}
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import {
  PASSWORD_STRENGTHS,
  type PasswordScore,
} from 'src/shared/utils/password-strength';
import { zxcvbn } from 'src/shared/utils/zxcvbn';
import { computed, ref, watch } from 'vue';

const props = defineProps<{ password: string }>();

const result = ref<{
  score: PasswordScore;
  warning: string;
  suggestions: string[];
}>();

const strength = computed(() => PASSWORD_STRENGTHS[result.value?.score ?? 0]);

// The result of an older, slower check must not replace a newer one
let checkId = 0;

watch(
  () => props.password,
  async (password) => {
    const id = ++checkId;

    if (password === '') {
      result.value = undefined;

      return;
    }

    const { score, feedback } = await zxcvbn(password);

    if (id === checkId) {
      result.value = {
        score,
        warning: feedback.warning ?? '',
        suggestions: feedback.suggestions,
      };
    }
  },
  { immediate: true },
);
</script>
