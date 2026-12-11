<template>
  <div
    v-if="result"
    class="password-strength"
  >
    <div
      class="meter"
      aria-hidden="true"
    >
      <span
        v-for="segment in 5"
        :key="segment"
        :style="{
          background: segment <= result.score + 1 ? strength.color : undefined,
        }"
      ></span>
    </div>

    <!-- Only the label is announced: the rest changes on every key -->
    <div aria-live="polite">Password strength: {{ strength.label }}</div>

    <ul v-if="result.warning || result.suggestions.length > 0">
      <li
        v-if="result.warning"
        class="warning"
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

<style scoped>
.password-strength {
  color: var(--muted-foreground);
  font-size: 13px;
  line-height: 1.4;
}

.meter {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 4px;
  margin-bottom: 6px;
}
.meter span {
  height: 4px;
  border-radius: 2px;
  background: var(--secondary);
}

ul {
  margin: 6px 0 0;
  padding-left: 18px;
}
.warning {
  color: var(--destructive);
}
</style>
