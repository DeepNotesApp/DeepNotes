<template>
  <h1 class="display-title left">{{ title }}</h1>

  <Gap style="height: 36px" />

  <div style="max-width: 600px">
    To send a request to join a group, a user has to:

    <ol class="steps">
      <li>
        Go to a page of the group they want to join and click on
        <b>Request access</b>.<br />

        <br />

        <ExpandableImage src="/help/joining-group/request-access-screen.webp" />
      </li>

      <li>
        Choose a name to use within the group and click <b>Ok</b>.<br />

        <br />

        <ExpandableImage src="/help/joining-group/request-access-dialog.webp" />
      </li>

      <li>
        Now wait for the admins to <b>accept</b> or <b>reject</b> the request.
      </li>
    </ol>
  </div>
</template>

<script setup lang="ts">
import ExpandableImage from 'src/shared/components/ExpandableImage.vue';
import Gap from 'src/shared/components/Gap.vue';
import { useMeta } from 'src/shared/utils/use-meta';
const title = 'How to join a group?';

useMeta(() => ({
  title: `${title} - Help - DeepNotes`,
}));
</script>

<style scoped lang="scss">
ol.steps > li {
  margin-bottom: 24px;
}

img {
  vertical-align: top;
  border: 1px solid color-mix(in srgb, var(--foreground) 30%, transparent);
}
</style>
