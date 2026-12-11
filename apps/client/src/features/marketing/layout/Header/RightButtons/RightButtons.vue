<template>
  <template v-if="!uiStore().loggedIn && uiStore().width >= BREAKPOINT_MD_MIN">
    <Button
      :as="RouterLink"
      variant="ghost"
      size="sm"
      class="rounded-lg"
      :to="{ name: 'login' }"
    >
      Log in
    </Button>

    <Button
      :as="RouterLink"
      size="sm"
      class="ml-2 rounded-lg"
      :to="{ name: 'register' }"
    >
      Start for free
    </Button>
  </template>

  <Button
    v-if="uiStore().loggedIn"
    as="a"
    size="sm"
    class="rounded-lg"
    :href="multiModePath('/pages')"
  >
    <span class="long">Go to pages</span>
    <span class="short">Pages</span>
    <span aria-hidden="true">→</span>
  </Button>
</template>

<script setup lang="ts">
import { BREAKPOINT_MD_MIN } from '@stdlib/misc';
import { uiStore } from 'src/core/stores';
import Button from 'src/shared/ui/button/Button.vue';
import { multiModePath } from 'src/shared/utils/misc';
import { RouterLink } from 'vue-router';
</script>

<style scoped>
.short {
  display: none;
}

/* The bar is crowded on a phone: the short label keeps the button and the
   menu from pushing each other out */
@media (max-width: 480px) {
  .long {
    display: none;
  }
  .short {
    display: inline;
  }
}
</style>
