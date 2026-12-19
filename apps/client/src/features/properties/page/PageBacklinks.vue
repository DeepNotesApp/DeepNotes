<template>
  <PanelSection title="Backlinks">
    <q-list
      style="
        border: 1px solid var(--border);
        border-radius: var(--radius);
        height: 180px;
        overflow: auto;
      "
    >
      <q-item
        v-if="backlinks.length === 0"
        style="color: var(--muted-foreground)"
      >
        <q-item-section>
          <q-item-label>No backlinks available</q-item-label>
        </q-item-section>
      </q-item>

      <div
        v-for="backlinkPageId in backlinks"
        :key="backlinkPageId"
      >
        <PageItem
          :icon="false"
          :page-id="backlinkPageId"
          prefer="absolute"
          @click="pages.goToPage(backlinkPageId, { fromParent: true })"
          style="padding-right: 8px"
        >
          <q-item-section side>
            <PagePopupOptions
              :page-id="backlinkPageId"
              :menu-props="{ anchor: 'bottom right', self: 'top right' }"
            >
              <q-item
                clickable
                v-ripple
                @click="deleteBacklink(backlinkPageId)"
              >
                <q-item-section avatar>
                  <AppIcon name="mdi-trash-can" />
                </q-item-section>

                <q-item-section>
                  <q-item-label>Delete backlink</q-item-label>
                </q-item-section>
              </q-item>
            </PagePopupOptions>
          </q-item-section>
        </PageItem>
      </div>
    </q-list>
  </PanelSection>
</template>

<script setup lang="ts">
import { trpcClient } from 'src/core/trpc';
import type { Page } from 'src/features/canvas/page';
import PageItem from 'src/features/pages/ui/PageItem.vue';
import PagePopupOptions from 'src/features/pages/ui/PagePopupOptions.vue';
import { usePages } from 'src/features/pages/use-pages';
import PanelSection from 'src/features/properties/PanelSection.vue';
import AppIcon from 'src/shared/components/AppIcon.vue';
import { $quasar } from 'src/shared/utils/helpers';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { handleError } from 'src/shared/utils/misc';
import type { Ref } from 'vue';
import { computed } from 'vue';

const pages = usePages();

const page = injectStrict<Ref<Page>>('page');

const backlinks = computed(
  (): string[] =>
    page.value.realtimeCtx.hget('page-backlinks', page.value.id, 'list') ?? [],
);

async function deleteBacklink(backlinkPageId: string) {
  try {
    await trpcClient.pages.backlinks.delete.mutate({
      sourcePageId: backlinkPageId,
      targetPageId: page.value.id,
    });

    $quasar().notify({
      message: 'Backlink deleted successfully.',
      color: 'positive',
    });
  } catch (error) {
    handleError(error);
  }
}
</script>

<style scoped lang="scss">
.group-name {
  color: var(--link);
}

.backlink {
  position: relative;

  > .menu-btn {
    position: absolute;

    top: 50%;
    right: -6px;

    transform: translate(-50%, -50%);

    min-width: 30px;
    min-height: 30px;
    width: 30px;
    height: 30px;
  }
}
</style>
