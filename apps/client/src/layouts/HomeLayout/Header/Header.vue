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
      <ResponsiveContainer style="display: flex; align-items: center">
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
          <ToolbarBtn
            icon="mdi-menu"
            icon-size="32px"
            btn-size="46px"
          >
            <q-menu
              anchor="bottom left"
              self="top left"
              auto-close
            >
              <q-list>
                <PrivacyPolicyItems v-if="$route.name === 'privacy-policy'" />
                <TermsOfServiceItems
                  v-if="$route.name === 'terms-of-service'"
                />
                <WhitepaperItems v-if="$route.name === 'whitepaper'" />
                <AccountItems v-if="$route.path.startsWith('/account/')" />
              </q-list>
            </q-menu>
          </ToolbarBtn>

          <Gap style="width: 10px" />
        </template>

        <!-- App name and Logo -->

        <q-toolbar-title style="overflow: visible; padding: 0px; flex: none">
          <router-link
            :to="{ name: 'home' }"
            style="display: flex; align-items: center"
          >
            <BrandLogo :size="36" />

            <div style="width: 8px"></div>

            <div
              style="
                font-size: 20px;
                font-weight: bold;
                color: var(--foreground);
                position: relative;
                letter-spacing: -0.01em;
              "
            >
              DeepNotes
            </div>
          </router-link>
        </q-toolbar-title>

        <!-- Center buttons -->

        <template v-if="uiStore().width >= BREAKPOINT_LG_MIN">
          <Gap style="width: 32px" />

          <DeepBtn
            label="Pricing"
            flat
            class="toolbar-btn"
            :to="{ name: 'pricing' }"
            :style="{
              'background-color':
                $route.name === 'pricing'
                  ? 'color-mix(in srgb, var(--foreground) 15%, transparent)'
                  : undefined,
            }"
          />

          <Gap style="width: 12px" />

          <DeepBtn
            label="Whitepaper"
            flat
            class="toolbar-btn"
            :to="{ name: 'whitepaper' }"
            :style="{
              'background-color':
                $route.name === 'whitepaper'
                  ? 'color-mix(in srgb, var(--foreground) 15%, transparent)'
                  : undefined,
            }"
          />

          <Gap style="width: 12px" />

          <DeepBtn
            label="Help"
            flat
            class="toolbar-btn"
            :to="{ name: 'help' }"
            :style="{
              'background-color':
                $route.name === 'help'
                  ? 'color-mix(in srgb, var(--foreground) 15%, transparent)'
                  : undefined,
            }"
          />
        </template>

        <q-space />

        <!-- The saved choice is only known in the browser -->
        <q-no-ssr>
          <ThemeToggle />

          <template #placeholder>
            <div style="width: 40px; height: 40px"></div>
          </template>
        </q-no-ssr>

        <Gap style="width: 8px" />

        <RightButtons></RightButtons>
        <RightMenu></RightMenu>
      </ResponsiveContainer>
    </q-toolbar>
  </q-header>
</template>

<script setup lang="ts">
import { BREAKPOINT_LG_MIN } from '@stdlib/misc';
import { useResizeObserver } from 'src/code/utils/misc';
import AccountItems from 'src/pages/home/Account/AccountItems.vue';
import PrivacyPolicyItems from 'src/pages/home/PrivacyPolicy/PrivacyPolicyItems.vue';
import TermsOfServiceItems from 'src/pages/home/TermsOfService/TermsOfServiceItems.vue';
import WhitepaperItems from 'src/pages/home/Whitepaper/WhitepaperItems.vue';
import type { ComponentPublicInstance } from 'vue';

import RightButtons from './RightButtons/RightButtons.vue';
import RightMenu from './RightButtons/RightMenu.vue';

const headerRef = ref<ComponentPublicInstance>();

useResizeObserver(
  () => headerRef.value!.$el,
  (entry) => {
    uiStore().headerHeight = entry.contentRect.height;
  },
);
</script>
