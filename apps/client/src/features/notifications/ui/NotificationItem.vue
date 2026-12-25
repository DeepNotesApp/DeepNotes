<template>
  <ListItem
    clickable
    class="p-3"
  >
    <ListItemSection>
      <slot></slot>

      <ListItemLabel
        class="mt-1.5"
        caption
      >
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
import ListItem from 'src/shared/ui/list/ListItem.vue';
import ListItemLabel from 'src/shared/ui/list/ListItemLabel.vue';
import ListItemSection from 'src/shared/ui/list/ListItemSection.vue';

defineProps<{
  notification: DeepNotesNotification;
}>();
</script>
