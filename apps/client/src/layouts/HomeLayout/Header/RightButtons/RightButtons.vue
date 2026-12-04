<template>
  <template v-if="!uiStore().loggedIn && uiStore().width >= BREAKPOINT_MD_MIN">
    <Button
      :as="RouterLink"
      variant="ghost"
      size="sm"
      :to="{ name: 'login' }"
    >
      Login
    </Button>

    <Button
      :as="RouterLink"
      size="sm"
      class="ml-2"
      :to="{ name: 'register' }"
    >
      Start for free
    </Button>
  </template>

  <Button
    v-if="uiStore().loggedIn"
    as="a"
    size="sm"
    :href="multiModePath('/pages')"
  >
    Go to pages
    <span aria-hidden="true">→</span>
  </Button>
</template>

<script setup lang="ts">
import { BREAKPOINT_MD_MIN } from '@stdlib/misc';
import { multiModePath } from 'src/code/utils/misc';
import Button from 'src/ui/button/Button.vue';
import { RouterLink } from 'vue-router';
</script>
