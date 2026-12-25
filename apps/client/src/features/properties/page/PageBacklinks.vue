<template>
  <PanelSection title="Backlinks">
    <div class="max-h-45 overflow-y-auto rounded-md border border-border p-1">
      <ListItem
        v-if="backlinks.length === 0"
        class="text-muted-foreground"
      >
        <ListItemSection>
          <ListItemLabel>No backlinks</ListItemLabel>
        </ListItemSection>
      </ListItem>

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
          <ListItemSection side>
            <PagePopupOptions
              :page-id="backlinkPageId"
              align="end"
            >
              <ListItem
                clickable
                @click="deleteBacklink(backlinkPageId)"
              >
                <ListItemSection avatar>
                  <AppIcon name="mdi-trash-can" />
                </ListItemSection>

                <ListItemSection>
                  <ListItemLabel>Delete backlink</ListItemLabel>
                </ListItemSection>
              </ListItem>
            </PagePopupOptions>
          </ListItemSection>
        </PageItem>
      </div>
    </div>
  </PanelSection>
</template>

<script setup lang="ts">
import { trpcClient } from 'src/core/trpc';
import type { Page } from 'src/features/canvas/page';
import PageItem from 'src/features/pages/ui/PageItem.vue';
import PagePopupOptions from 'src/features/pages/ui/PagePopupOptions.vue';
import { usePages } from 'src/features/pages/use-pages';
import AppIcon from 'src/shared/components/AppIcon.vue';
import ListItem from 'src/shared/ui/list/ListItem.vue';
import ListItemLabel from 'src/shared/ui/list/ListItemLabel.vue';
import ListItemSection from 'src/shared/ui/list/ListItemSection.vue';
import { showToast } from 'src/shared/ui/toast';
import { injectStrict } from 'src/shared/utils/inject-strict';
import { handleError } from 'src/shared/utils/misc';
import type { Ref } from 'vue';
import { computed } from 'vue';

import PanelSection from '../PanelSection.vue';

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

    showToast({
      message: 'Backlink deleted successfully.',
      type: 'positive',
    });
  } catch (error) {
    handleError(error);
  }
}
</script>
