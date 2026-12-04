<template>
  <q-drawer
    :mini="!uiStore().rightSidebarExpanded"
    :model-value="true"
    side="right"
    bordered
    no-swipe-open
    no-swipe-close
    no-swipe-backdrop
    behavior="desktop"
    style="
      display: flex;
      flex-direction: column;
      background-color: var(--sidebar);
      min-width: 299px;
      max-width: 299px;
    "
  >
    <q-toolbar
      style="
        padding: 0;
        flex: none;
        background-color: var(--canvas);
        height: 32px;
        min-height: 0;
        overflow: hidden;
      "
    >
      <q-avatar style="margin-left: 9px">
        <q-icon
          name="mdi-chart-box"
          size="20px"
        />
      </q-avatar>

      <q-toolbar-title
        v-if="uiStore().rightSidebarExpanded"
        style="
          margin-left: -2px;
          text-align: left;
          color: var(--foreground);
          font-size: 13.5px;
        "
      >
        <template v-if="page.activeElem.react.value?.type === 'note'">
          Note properties
        </template>
        <template v-else-if="page.activeElem.react.value?.type === 'arrow'">
          Arrow properties
        </template>
        <template v-else> Page properties </template>
      </q-toolbar-title>
    </q-toolbar>

    <div style="overflow-y: auto; height: 0; flex: 1">
      <NoteProperties v-if="page.activeElem.react.value?.type === 'note'" />
      <ArrowProperties
        v-else-if="page.activeElem.react.value?.type === 'arrow'"
      />
      <PageProperties v-else />
    </div>
  </q-drawer>
</template>

<script setup lang="ts">
import ArrowProperties from './ArrowProperties.vue';
import NoteProperties from './NoteProperties/NoteProperties.vue';
import PageProperties from './PageProperties/PageProperties.vue';

const page = computed(() => internals.pages.react.page);

provide('page', page);
</script>

<style scoped lang="scss">
.q-drawer-container :deep() {
  .q-drawer {
    border-left: 1px solid
      color-mix(in srgb, var(--foreground) 12%, transparent) !important;
  }

  // One accent action per view ("Create new page"): the other buttons of the
  // sidebar are quiet, like the secondary ones, so the accent means something
  .q-btn.bg-primary:not(.new-page-button) {
    background-color: transparent !important;
    border: 1px solid var(--input);
    color: var(--foreground) !important;

    &:hover {
      background-color: var(--secondary) !important;
    }
  }

  // The split dropdown is made of several buttons inside .new-page-button
  .new-page-button .q-btn.bg-primary,
  .q-btn.bg-primary.new-page-button {
    background-color: var(--primary) !important;
    border-color: transparent;
    color: var(--primary-foreground) !important;
  }
}
</style>
