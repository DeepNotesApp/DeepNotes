<template>
  <q-page>
    <ResponsiveContainer>
      <Gap style="height: 96px" />

      <h1 class="display-title">Help</h1>

      <Gap style="height: 40px" />

      <ul class="question-list">
        <li>
          <router-link :to="{ name: 'help/what-is-deepnotes' }">
            What is DeepNotes? Also, why?
          </router-link>
        </li>

        <li>
          <router-link :to="{ name: 'help/forgot-password' }">
            I've forgotten my password. What can I do?
          </router-link>
        </li>

        <li>
          <router-link :to="{ name: 'help/offline-usage' }">
            Can I use DeepNotes while offline?
          </router-link>
        </li>

        <li>
          <router-link :to="{ name: 'help/multi-page-text-search' }">
            Can I search text across multiple pages?
          </router-link>
        </li>

        <li>
          <router-link :to="{ name: 'help/creating-group' }">
            How to create a group?
          </router-link>
        </li>

        <li>
          <router-link :to="{ name: 'help/inviting-users' }">
            How to invite users to a group?
          </router-link>
        </li>

        <li>
          <router-link :to="{ name: 'help/joining-group' }">
            How to join a group?
          </router-link>
        </li>

        <li>
          <router-link :to="{ name: 'help/refund-policy' }">
            What is the refund policy on DeepNotes?
          </router-link>
        </li>

        <li>
          <router-link :to="{ name: 'help/subscription-expiration' }">
            What happens when my subscription expires?
          </router-link>
        </li>
      </ul>

      <Gap style="height: 80px" />

      <div class="prose centered">
        Have other questions? Feel free to reach out on our socials.<br />
        We are most active on
        <a href="https://discord.gg/UaF2gPTUPh"><b>Discord</b></a
        >.
      </div>

      <Gap style="height: 160px" />
    </ResponsiveContainer>
  </q-page>
</template>

<script setup lang="ts">
import Gap from 'src/shared/components/Gap.vue';
import ResponsiveContainer from 'src/shared/components/ResponsiveContainer.vue';
import { useMeta } from 'src/shared/utils/use-meta';
useMeta(() => ({
  title: 'Help - DeepNotes',
}));
</script>

<style scoped lang="scss">
.question-list {
  max-width: 640px;
  margin: 0 auto;
  padding: 0;
  list-style: none;
  border-top: 1px solid var(--border);

  > li {
    border-bottom: 1px solid var(--border);
  }

  a {
    display: block;
    padding: 14px 4px;
    color: var(--foreground);
    font-weight: 500;
  }
  a:hover {
    color: var(--link);
  }
}
</style>
