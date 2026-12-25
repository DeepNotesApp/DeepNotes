<template>
  <header
    ref="headerRef"
    class="home-header absolute inset-x-0 top-0 z-(--z-toolbar) flex h-16 items-center border-0 border-b border-solid border-border"
  >
    <ResponsiveContainer class="flex items-center">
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
        <Menu>
          <template #trigger>
            <ToolbarBtn
              icon="mdi-menu"
              aria-label="Contents"
            />
          </template>

          <PrivacyPolicyItems v-if="$route.name === 'privacy-policy'" />
          <TermsOfServiceItems v-if="$route.name === 'terms-of-service'" />
          <WhitepaperItems v-if="$route.name === 'whitepaper'" />
          <AccountItems v-if="$route.path.startsWith('/account/')" />
        </Menu>

        <Gap class="w-2.5" />
      </template>

      <!-- App name and Logo -->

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
        <ClientOnly>
          <ThemeToggle />

          <template #placeholder>
            <div class="h-8 w-8"></div>
          </template>
        </ClientOnly>

        <Gap class="w-2" />
      </template>

      <RightButtons></RightButtons>
      <RightMenu></RightMenu>
    </ResponsiveContainer>
  </header>
</template>

<script setup lang="ts">
import { BREAKPOINT_LG_MIN, BREAKPOINT_MD_MIN } from '@stdlib/misc';
import { uiStore } from 'src/core/stores';
import AccountItems from 'src/features/account/AccountItems.vue';
import PrivacyPolicyItems from 'src/features/marketing/PrivacyPolicy/PrivacyPolicyItems.vue';
import TermsOfServiceItems from 'src/features/marketing/TermsOfService/TermsOfServiceItems.vue';
import WhitepaperItems from 'src/features/marketing/Whitepaper/WhitepaperItems.vue';
import BrandLogo from 'src/shared/components/BrandLogo.vue';
import ClientOnly from 'src/shared/components/ClientOnly.vue';
import Gap from 'src/shared/components/Gap.vue';
import ResponsiveContainer from 'src/shared/components/ResponsiveContainer.vue';
import ThemeToggle from 'src/shared/components/ThemeToggle.vue';
import ToolbarBtn from 'src/shared/components/ToolbarBtn.vue';
import { Menu } from 'src/shared/ui/menu';
import { useResizeObserver } from 'src/shared/utils/misc';
import { ref } from 'vue';

import RightButtons from './RightButtons/RightButtons.vue';
import RightMenu from './RightButtons/RightMenu.vue';

const NAV = [
  { name: 'pricing', label: 'Pricing' },
  { name: 'compare', label: 'Compare' },
  { name: 'whitepaper', label: 'Whitepaper' },
];

const headerRef = ref<HTMLElement>();

useResizeObserver(
  () => headerRef.value,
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
