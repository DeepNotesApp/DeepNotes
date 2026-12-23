<template>
  <q-page>
    <ResponsiveContainer>
      <Gap class="h-37.5" />

      <h1 class="display-title">DeepNotes is now web only</h1>

      <Gap class="h-10" />

      <div
        class="mx-auto my-0 max-w-155 text-center text-muted-foreground"
        style="font-size: 17px; line-height: 1.6"
      >
        <p>
          The desktop and mobile apps are discontinued and will no longer
          receive updates. Please use DeepNotes in your browser, on computers,
          phones and tablets.
        </p>

        <p>
          Your notes are stored with your account, so they are here when you log
          in with the same email address and password.
        </p>

        <p>
          Subscribed on an iPhone or iPad? That subscription is billed by Apple:
          you can manage or cancel it in your Apple account settings.
        </p>

        <p>
          Questions or trouble logging in? Write to
          <a href="mailto:contact@deepnotes.app">contact@deepnotes.app</a>.
        </p>
      </div>

      <Gap class="h-10" />

      <div class="flex flex-nowrap! justify-center">
        <DeepBtn
          label="Open the web app"
          color="primary"
          :href="multiModePath('/pages')"
          style="padding: 10px 20px; font-size: 15px"
        />
      </div>

      <Gap class="h-45" />
    </ResponsiveContainer>
  </q-page>
</template>

<script setup lang="ts">
import DeepBtn from 'src/shared/components/DeepBtn.vue';
import Gap from 'src/shared/components/Gap.vue';
import ResponsiveContainer from 'src/shared/components/ResponsiveContainer.vue';
import { multiModePath } from 'src/shared/utils/misc';
import { useMeta } from 'src/shared/utils/use-meta';

useMeta(() => ({
  title: 'Apps discontinued - DeepNotes',
  meta: {
    description: {
      name: 'description',
      content:
        'The DeepNotes desktop and mobile apps are discontinued. DeepNotes runs in any modern browser and can be installed from it.',
    },
  },
}));
</script>
