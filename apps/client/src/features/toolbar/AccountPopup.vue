<template>
  <q-menu
    anchor="bottom right"
    self="top right"
  >
    <q-list style="min-width: 240px">
      <template v-if="uiStore().loggedIn">
        <q-item>
          <q-item-section style="font-weight: bold">
            <q-item-label>
              {{ selfUserEmail().get() }}
            </q-item-label>
          </q-item-section>
        </q-item>

        <Separator />
      </template>

      <q-item
        clickable
        v-close-popup
        :href="multiModePath('/')"
      >
        <q-item-section avatar>
          <AppIcon name="mdi-home" />
        </q-item-section>
        <q-item-section>Go to homepage</q-item-section>
      </q-item>

      <template v-if="uiStore().loggedIn">
        <slot></slot>

        <q-item
          clickable
          v-close-popup
          :href="multiModePath('/account/general')"
        >
          <q-item-section avatar>
            <AppIcon name="mdi-account" />
          </q-item-section>
          <q-item-section>Account settings</q-item-section>
        </q-item>
      </template>

      <template v-else>
        <q-item
          clickable
          v-close-popup
          :href="multiModePath('/login')"
        >
          <q-item-section avatar>
            <AppIcon name="mdi-login" />
          </q-item-section>
          <q-item-section>Login</q-item-section>
        </q-item>

        <q-item
          clickable
          v-close-popup
          :href="multiModePath('/register')"
        >
          <q-item-section avatar>
            <AppIcon name="mdi-account-plus" />
          </q-item-section>
          <q-item-section>Register</q-item-section>
        </q-item>

        <slot></slot>
      </template>

      <q-item>
        <q-item-section avatar>
          <AppIcon name="mdi-theme-light-dark" />
        </q-item-section>
        <q-item-section>Theme</q-item-section>
        <q-item-section side>
          <ThemeSegments />
        </q-item-section>
      </q-item>

      <Separator />

      <q-item
        clickable
        v-close-popup
        :href="multiModePath('/pricing')"
      >
        <q-item-section avatar>
          <AppIcon name="mdi-currency-usd" />
        </q-item-section>
        <q-item-section>Pricing</q-item-section>
      </q-item>

      <q-item
        clickable
        v-close-popup
        :href="multiModePath('/whitepaper')"
      >
        <q-item-section avatar>
          <AppIcon name="mdi-file-document" />
        </q-item-section>
        <q-item-section>Whitepaper</q-item-section>
      </q-item>

      <q-item
        clickable
        v-close-popup
        @click="openFeedbackDialog()"
      >
        <q-item-section avatar>
          <AppIcon name="mdi-message-text" />
        </q-item-section>
        <q-item-section>Give feedback</q-item-section>
      </q-item>

      <q-item
        v-if="uiStore().loggedIn"
        clickable
        v-close-popup
        @click="logout()"
      >
        <q-item-section avatar>
          <AppIcon name="mdi-logout" />
        </q-item-section>
        <q-item-section>Logout</q-item-section>
      </q-item>
    </q-list>
  </q-menu>
</template>

<script setup lang="ts">
import { selfUserEmail } from 'src/core/self-user-name';
import { uiStore } from 'src/core/stores';
import { logout } from 'src/features/auth/logout';
import { openFeedbackDialog } from 'src/features/feedback/open-feedback-dialog';
import AppIcon from 'src/shared/components/AppIcon.vue';
import ThemeSegments from 'src/shared/components/ThemeSegments.vue';
import { Separator } from 'src/shared/ui/separator';
import { multiModePath } from 'src/shared/utils/misc';
</script>
