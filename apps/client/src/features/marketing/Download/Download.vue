<template>
  <div>
    <ResponsiveContainer class="pt-24 pb-32">
      <h1 class="display-title">DeepNotes is now web only</h1>

      <div
        class="mx-auto mt-10 max-w-155 text-center text-lg text-muted-foreground"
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

      <div class="mt-10 flex justify-center">
        <Button
          variant="outline"
          href="/pages"
          size="lg"
        >
          Open the web app
        </Button>
      </div>
    </ResponsiveContainer>
  </div>
</template>

<script setup lang="ts">
import ResponsiveContainer from 'src/shared/components/ResponsiveContainer.vue';
import Button from 'src/shared/ui/button/Button.vue';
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
