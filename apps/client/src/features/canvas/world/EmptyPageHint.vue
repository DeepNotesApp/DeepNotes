<template>
  <!-- The only instructions in the app: what cannot be guessed from the screen -->
  <div class="max-w-96 px-6 text-center text-balance">
    <p class="m-0 text-base font-medium">
      {{ capitalize(doubleClick) }} anywhere to create a note
    </p>

    <ul
      class="m-0 mt-4 grid list-none gap-2 p-0 text-[0.8125rem] leading-snug text-muted-foreground"
    >
      <li>Drag the arrows around a note to connect it to another.</li>
      <li>
        In the right panel, make a note a container to put notes inside it, or
        give it a page of its own.
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { capitalize } from 'lodash';
import { useDoubleClickName } from 'src/shared/utils/touch';

const doubleClick = useDoubleClickName();
</script>
