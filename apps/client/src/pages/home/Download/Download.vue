<template>
  <q-page>
    <ResponsiveContainer>
      <Gap style="height: 150px" />

      <div style="font-size: 45px; font-weight: bold; text-align: center">
        DeepNotes is now web only
      </div>

      <Gap style="height: 40px" />

      <div
        style="
          max-width: 620px;
          margin: 0 auto;
          font-size: 17px;
          line-height: 1.6;
          text-align: center;
          color: var(--muted-foreground);
        "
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

      <Gap style="height: 40px" />

      <div style="display: flex; justify-content: center">
        <DeepBtn
          label="Open the web app"
          color="primary"
          :href="multiModePath('/pages')"
          style="padding: 10px 20px; font-size: 15px"
        />
      </div>

      <Gap style="height: 180px" />
    </ResponsiveContainer>
  </q-page>
</template>

<script setup lang="ts">
import { multiModePath } from 'src/code/utils/misc';

useMeta(() => ({
  title: 'Apps discontinued - DeepNotes',
}));
</script>
