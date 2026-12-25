<template>
  <div
    v-if="page.findAndReplace.active"
    class="find-and-replace"
  >
    <div class="fields">
      <TextField
        placeholder="Find"
        v-model="find"
        autofocus
      />

      <TextField
        v-if="page.findAndReplace.replacing"
        placeholder="Replace"
        v-model="replacement"
      />
    </div>

    <div class="buttons">
      <div>
        <IconButton
          tooltip="Find next"
          icon="mdi-arrow-down"
          @click="page.findAndReplace.findNext()"
        />

        <IconButton
          tooltip="Find previous"
          icon="mdi-arrow-up"
          @click="page.findAndReplace.findPrev()"
        />
      </div>

      <div v-if="page.findAndReplace.replacing">
        <IconButton
          tooltip="Replace"
          icon="mdi-file-find-outline"
          @click="page.findAndReplace.replace(replacement)"
        />

        <IconButton
          tooltip="Replace all"
          icon="mdi-find-replace"
          @click="page.findAndReplace.replaceAll(replacement)"
        />
      </div>
    </div>

    <div class="count">{{ page.findAndReplace.resultCount }} results</div>
  </div>
</template>

<script lang="ts">
const find = ref('');
const replacement = ref('');
</script>

<script setup lang="ts">
import type { Page } from 'src/features/canvas/page';
import IconButton from 'src/shared/ui/button/IconButton.vue';
import TextField from 'src/shared/ui/form/TextField.vue';
import { ref, watch } from 'vue';

const props = defineProps<{ page: Page }>();

watch([() => props.page.findAndReplace.active, find, replacement], async () => {
  props.page.findAndReplace.collectElems();
  await props.page.findAndReplace.updateSearch(find.value);
});
</script>

<style lang="scss" scoped>
.find-and-replace {
  position: absolute;
  top: 56px;
  right: 12px;
  display: grid;
  grid-template-columns: 160px auto;
  gap: 4px 8px;
  padding: 8px;
  border: 1px solid var(--border);
  border-radius: var(--radius-surface);
  background-color: var(--card);
  pointer-events: auto;
}

.fields {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.buttons {
  display: flex;
  flex-direction: column;
  gap: 8px;

  > div {
    display: flex;
    height: var(--control);
    align-items: center;
  }
}

.count {
  grid-column: 1 / -1;
  color: var(--muted-foreground);
  font-size: var(--text-xs);
}
</style>
