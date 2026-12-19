<template>
  <ListItem clickable>
    <ListItemSection>
      <slot></slot>

      <Gap style="height: 6px" />

      <ListItemLabel caption>
        {{
          relativeTimeStr(
            new Date(notification.dateTime).getTime() - Date.now(),
          )
        }}
      </ListItemLabel>
    </ListItemSection>
  </ListItem>
</template>

<script setup lang="ts">
import type { DeepNotesNotification } from '@deeplib/misc';
import { relativeTimeStr } from '@stdlib/misc';
import Gap from 'src/shared/components/Gap.vue';
import ListItem from 'src/shared/components/list/ListItem.vue';
import ListItemLabel from 'src/shared/components/list/ListItemLabel.vue';
import ListItemSection from 'src/shared/components/list/ListItemSection.vue';

defineProps<{
  notification: DeepNotesNotification;
}>();
</script>

<style scoped>
[data-slot='list-item'] {
  margin: 8px;

  border-radius: 4px;

  padding: 12px 14px;

  background-color: var(--secondary);
}
</style>
