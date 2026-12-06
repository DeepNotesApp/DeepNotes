<template>
  <div
    v-if="page.findAndReplace.react.active"
    class="find-and-replace"
  >
    <div class="fields">
      <TextField
        dense
        placeholder="Find"
        v-model="find"
        autofocus
      />

      <TextField
        v-if="page.findAndReplace.react.replace"
        dense
        placeholder="Replace"
        v-model="replacement"
      />
    </div>

    <div class="buttons">
      <div>
        <ToolbarBtn
          tooltip="Find next"
          icon="mdi-arrow-down"
          @click="page.findAndReplace.findNext()"
        />

        <ToolbarBtn
          tooltip="Find previous"
          icon="mdi-arrow-up"
          @click="page.findAndReplace.findPrev()"
        />
      </div>

      <div v-if="page.findAndReplace.react.replace">
        <ToolbarBtn
          tooltip="Replace"
          icon="mdi-file-find-outline"
          @click="page.findAndReplace.replace(replacement)"
        />

        <ToolbarBtn
          tooltip="Replace all"
          icon="mdi-find-replace"
          @click="page.findAndReplace.replaceAll(replacement)"
        />
      </div>
    </div>

    <div class="count">{{ page.findAndReplace.react.resultCount }} results</div>
  </div>
</template>

<script lang="ts">
const find = ref('');
const replacement = ref('');
</script>

<script setup lang="ts">
import { usePages } from 'src/features/pages/use-pages';
import TextField from 'src/shared/components/TextField.vue';
import ToolbarBtn from 'src/shared/components/ToolbarBtn.vue';
import { computed, ref, watch } from 'vue';

const pages = usePages();
const page = computed(() => pages.page);

watch(
  [() => page.value.findAndReplace.react.active, find, replacement],
  async () => {
    page.value.findAndReplace.collectElems();
    await page.value.findAndReplace.updateSearch(find.value);
  },
);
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
  border-radius: calc(var(--radius) + 4px);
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
    height: 40px;
    align-items: center;
  }
}

.count {
  grid-column: 1 / -1;
  color: var(--muted-foreground);
  font-size: 12px;
}
</style>
