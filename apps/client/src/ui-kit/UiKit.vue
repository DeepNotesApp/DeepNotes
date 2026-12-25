<template>
  <TooltipProvider>
    <div class="grid h-full grid-cols-2 overflow-y-auto">
      <template
        v-for="density in DENSITIES"
        :key="density"
      >
        <div
          v-for="theme in THEMES"
          :key="theme"
          :class="theme"
          :data-density="density"
        >
          <div class="h-full bg-background p-6 text-foreground">
            <h2 class="m-0 mb-4 text-lg font-semibold">
              {{ theme }}, {{ density }}
            </h2>

            <KitControls :name="`${theme}-${density}`" />
          </div>
        </div>
      </template>
    </div>
  </TooltipProvider>
</template>

<script setup lang="ts">
import { TooltipProvider } from 'reka-ui';

import KitControls from './KitControls.vue';

// Every control in both themes and both densities, side by side: what does not
// belong with the rest is seen at once. Run `pnpm dev` and open /ui-kit.html.
const THEMES = ['light', 'dark'];
const DENSITIES = ['comfortable', 'compact'];
</script>
