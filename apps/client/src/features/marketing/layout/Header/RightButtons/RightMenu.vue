<template>
  <template v-if="uiStore().loggedIn || uiStore().width < BREAKPOINT_LG_MIN">
    <Gap
      :style="{ width: uiStore().width < BREAKPOINT_MD_MIN ? '4px' : '8px' }"
    />

    <ToolbarBtn :icon="uiStore().loggedIn ? 'mdi-account' : 'mdi-menu'">
      <q-menu
        anchor="bottom right"
        self="top right"
        auto-close
      >
        <q-list>
          <template v-if="uiStore().loggedIn">
            <q-item>
              <q-item-section style="font-weight: bold">
                <q-item-label>
                  {{ selfUserEmail().get() }}
                </q-item-label>
              </q-item-section>
            </q-item>

            <q-separator />
          </template>

          <template
            v-if="!uiStore().loggedIn && uiStore().width < BREAKPOINT_MD_MIN"
          >
            <q-item
              clickable
              :to="{ name: 'login' }"
            >
              <q-item-section avatar>
                <q-icon name="mdi-login" />
              </q-item-section>
              <q-item-section>Login</q-item-section>
            </q-item>

            <q-item
              clickable
              :to="{ name: 'register' }"
            >
              <q-item-section avatar>
                <q-icon name="mdi-account-plus" />
              </q-item-section>
              <q-item-section>Sign Up</q-item-section>
            </q-item>
          </template>

          <template v-if="uiStore().loggedIn">
            <q-item
              clickable
              :to="{ name: 'account/general' }"
            >
              <q-item-section avatar>
                <q-icon name="mdi-account" />
              </q-item-section>
              <q-item-section>Account settings</q-item-section>
            </q-item>
          </template>

          <template v-if="uiStore().width < BREAKPOINT_LG_MIN">
            <q-item
              clickable
              :to="{ name: 'pricing' }"
            >
              <q-item-section avatar>
                <q-icon name="mdi-currency-usd" />
              </q-item-section>
              <q-item-section>Pricing</q-item-section>
            </q-item>

            <q-item
              clickable
              :to="{ name: 'whitepaper' }"
            >
              <q-item-section avatar>
                <q-icon name="mdi-file-document" />
              </q-item-section>
              <q-item-section>Whitepaper</q-item-section>
            </q-item>

            <q-item
              clickable
              :to="{ name: 'help' }"
            >
              <q-item-section avatar>
                <q-icon name="mdi-help" />
              </q-item-section>
              <q-item-section>Help</q-item-section>
            </q-item>
          </template>

          <q-item v-if="uiStore().width < BREAKPOINT_MD_MIN">
            <q-item-section avatar>
              <q-icon name="mdi-theme-light-dark" />
            </q-item-section>
            <q-item-section>Theme</q-item-section>
            <q-item-section side>
              <q-no-ssr>
                <ThemeSegments />
              </q-no-ssr>
            </q-item-section>
          </q-item>

          <q-item
            clickable
            @click="openFeedbackDialog()"
          >
            <q-item-section avatar>
              <q-icon name="mdi-message-text" />
            </q-item-section>
            <q-item-section>Give feedback</q-item-section>
          </q-item>

          <template v-if="uiStore().loggedIn">
            <q-item
              clickable
              @click="logout()"
            >
              <q-item-section avatar>
                <q-icon name="mdi-logout" />
              </q-item-section>
              <q-item-section>Logout</q-item-section>
            </q-item>
          </template>
        </q-list>
      </q-menu>
    </ToolbarBtn>
  </template>
</template>

<script setup lang="ts">
import { BREAKPOINT_LG_MIN, BREAKPOINT_MD_MIN } from '@stdlib/misc';
import { selfUserEmail } from 'src/core/self-user-name';
import { uiStore } from 'src/core/stores';
import { logout } from 'src/features/auth/logout';
import { openFeedbackDialog } from 'src/features/feedback/open-feedback-dialog';
import Gap from 'src/shared/components/Gap.vue';
import ThemeSegments from 'src/shared/components/ThemeSegments.vue';
import ToolbarBtn from 'src/shared/components/ToolbarBtn.vue';
</script>
