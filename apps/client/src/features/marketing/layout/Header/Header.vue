<template>
  <q-header
    ref="headerRef"
    class="home-header"
    :height-hint="64"
  >
    <q-toolbar
      style="
        height: 64px;
        border-bottom: 1px solid var(--border);
        padding: 0;
        min-height: 0;
      "
    >
      <ResponsiveContainer class="flex flex-nowrap! items-center">
        <!-- Left menu-->

        <template
          v-if="
            uiStore().width < BREAKPOINT_LG_MIN &&
            ($route.name === 'privacy-policy' ||
              $route.name === 'terms-of-service' ||
              $route.name === 'whitepaper' ||
              $route.path.startsWith('/account/'))
          "
        >
          <ToolbarBtn icon="mdi-menu">
            <q-menu
              anchor="bottom left"
              self="top left"
              auto-close
            >
              <div>
                <PrivacyPolicyItems v-if="$route.name === 'privacy-policy'" />
                <TermsOfServiceItems
                  v-if="$route.name === 'terms-of-service'"
                />
                <WhitepaperItems v-if="$route.name === 'whitepaper'" />
                <AccountItems v-if="$route.path.startsWith('/account/')" />
              </div>
            </q-menu>
          </ToolbarBtn>

          <Gap class="w-2.5" />
        </template>

        <!-- App name and Logo -->

        <q-toolbar-title style="overflow: visible; padding: 0px; flex: none">
          <router-link
            :to="{ name: 'home' }"
            style="display: flex; align-items: center"
          >
            <BrandLogo :size="28" />

            <div class="w-2"></div>

            <div
              class="relative font-semibold text-foreground"
              style="font-size: 17px; letter-spacing: -0.01em"
            >
              DeepNotes
            </div>
          </router-link>
        </q-toolbar-title>

        <!-- Center buttons -->

        <template v-if="uiStore().width >= BREAKPOINT_LG_MIN">
          <Gap class="w-6" />

          <router-link
            v-for="item in NAV"
            :key="item.name"
            :to="{ name: item.name }"
            class="nav-link"
            :class="{ active: $route.name === item.name }"
          >
            {{ item.label }}
          </router-link>
        </template>

        <div class="grow!" />

        <!-- The saved choice is only known in the browser. On narrow screens
             it moves into the menu: the bar has no room for it. -->
        <template v-if="uiStore().width >= BREAKPOINT_MD_MIN">
          <q-no-ssr>
            <ThemeToggle />

            <template #placeholder>
              <div class="h-8 w-8"></div>
            </template>
          </q-no-ssr>

          <Gap class="w-2" />
        </template>

        <RightButtons></RightButtons>
        <RightMenu></RightMenu>
      </ResponsiveContainer>
    </q-toolbar>
  </q-header>
</template>

<script setup lang="ts">
import { BREAKPOINT_LG_MIN, BREAKPOINT_MD_MIN } from '@stdlib/misc';
import { uiStore } from 'src/core/stores';
import AccountItems from 'src/features/account/AccountItems.vue';
import PrivacyPolicyItems from 'src/features/marketing/PrivacyPolicy/PrivacyPolicyItems.vue';
import TermsOfServiceItems from 'src/features/marketing/TermsOfService/TermsOfServiceItems.vue';
import WhitepaperItems from 'src/features/marketing/Whitepaper/WhitepaperItems.vue';
import BrandLogo from 'src/shared/components/BrandLogo.vue';
import Gap from 'src/shared/components/Gap.vue';
import ResponsiveContainer from 'src/shared/components/ResponsiveContainer.vue';
import ThemeToggle from 'src/shared/components/ThemeToggle.vue';
import ToolbarBtn from 'src/shared/components/ToolbarBtn.vue';
import { useResizeObserver } from 'src/shared/utils/misc';
import type { ComponentPublicInstance } from 'vue';
import { ref } from 'vue';

import RightButtons from './RightButtons/RightButtons.vue';
import RightMenu from './RightButtons/RightMenu.vue';

const NAV = [
  { name: 'pricing', label: 'Pricing' },
  { name: 'compare', label: 'Compare' },
  { name: 'whitepaper', label: 'Whitepaper' },
];

const headerRef = ref<ComponentPublicInstance>();

useResizeObserver(
  () => headerRef.value?.$el,
  (entry) => {
    uiStore().headerHeight = entry.contentRect.height;
  },
);
</script>

<style scoped>
.nav-link {
  padding: 6px 12px;
  border-radius: var(--radius);
  color: var(--muted-foreground);
  font-size: 14px;
  font-weight: 500;
}
.nav-link:hover {
  background: var(--hover);
  color: var(--foreground);
}
.nav-link.active {
  color: var(--foreground);
}
</style>
