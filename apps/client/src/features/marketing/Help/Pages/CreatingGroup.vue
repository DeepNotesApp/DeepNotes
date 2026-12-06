<template>
  <h1 class="display-title left">{{ title }}</h1>

  <Gap style="height: 36px" />

  <div style="max-width: 700px">
    You can create private and public groups if you're
    <b>subscribed to the pro plan</b>.<br />

    <br />

    In order to create a group you have to:

    <ol>
      <li>
        <b>Open the New page dialog</b> by clicking on <b>Create new page</b> or
        <b>Create with options</b> on the expanded right sidebar.<br />

        <br />

        <div>
          <ExpandableImage
            style="
              vertical-align: top;
              border: 1px solid
                color-mix(in srgb, var(--foreground) 30%, transparent);
            "
            src="/help/creating-group/create-new-page.webp"
          />

          <InlineGap style="width: 24px" />

          <ExpandableImage
            style="
              vertical-align: top;
              border: 1px solid
                color-mix(in srgb, var(--foreground) 30%, transparent);
            "
            src="/help/creating-group/create-with-options.webp"
          />
        </div>

        <br />
      </li>

      <li>
        Select <b>(New group)</b> as the target group of the new page.<br />

        <br />

        <div>
          <ExpandableImage
            style="
              vertical-align: top;
              border: 1px solid
                color-mix(in srgb, var(--foreground) 30%, transparent);
            "
            src="/help/creating-group/new-page-dialog.webp"
          />

          <InlineGap style="width: 24px" />

          <ExpandableImage
            style="
              vertical-align: top;
              border: 1px solid
                color-mix(in srgb, var(--foreground) 30%, transparent);
            "
            src="/help/creating-group/new-page-dialog-group.webp"
          />
        </div>

        <br />
      </li>

      <li>
        Fill the group creation fields and click Ok.<br />

        <br />

        <ExpandableImage
          style="
            vertical-align: top;
            border: 1px solid
              color-mix(in srgb, var(--foreground) 30%, transparent);
          "
          src="/help/creating-group/new-group.webp"
        />
      </li>
    </ol>
  </div>
</template>

<script setup lang="ts">
import ExpandableImage from 'src/shared/components/ExpandableImage.vue';
import Gap from 'src/shared/components/Gap.vue';
import InlineGap from 'src/shared/components/InlineGap.vue';
import { useMeta } from 'src/shared/utils/use-meta';
const title = 'How to create a group?';

useMeta(() => ({
  title: `${title} - Help - DeepNotes`,
}));
</script>
