<template>
  <q-menu
    anchor="bottom right"
    self="top right"
  >
    <q-list>
      <template v-if="uiStore().loggedIn">
        <q-item>
          <q-item-section style="font-weight: bold">
            <q-item-label>
              {{ selfUserName().get() }}
            </q-item-label>
          </q-item-section>
        </q-item>

        <q-separator />

        <slot></slot>

        <q-item
          clickable
          v-close-popup
          :href="multiModePath('/account/general')"
        >
          <q-item-section avatar>
            <q-icon name="mdi-account" />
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
            <q-icon name="mdi-login" />
          </q-item-section>
          <q-item-section>Login</q-item-section>
        </q-item>

        <q-item
          clickable
          v-close-popup
          :href="multiModePath('/register')"
        >
          <q-item-section avatar>
            <q-icon name="mdi-account-plus" />
          </q-item-section>
          <q-item-section>Register</q-item-section>
        </q-item>

        <slot></slot>
      </template>

      <q-item clickable>
        <q-item-section avatar>
          <q-icon name="mdi-theme-light-dark" />
        </q-item-section>
        <q-item-section>Theme</q-item-section>
        <q-item-section side>
          <q-icon name="mdi-chevron-right" />
        </q-item-section>

        <q-menu
          anchor="top end"
          self="top start"
        >
          <q-list style="min-width: 160px">
            <ThemeOptions />
          </q-list>
        </q-menu>
      </q-item>

      <q-separator />

      <q-item
        clickable
        v-close-popup
        :href="multiModePath('/pricing')"
      >
        <q-item-section avatar>
          <q-icon name="mdi-currency-usd" />
        </q-item-section>
        <q-item-section>Pricing</q-item-section>
      </q-item>

      <q-item
        clickable
        v-close-popup
        :href="multiModePath('/whitepaper')"
      >
        <q-item-section avatar>
          <q-icon name="mdi-file-document" />
        </q-item-section>
        <q-item-section>Whitepaper</q-item-section>
      </q-item>

      <q-item
        clickable
        v-close-popup
        :href="multiModePath('/help')"
      >
        <q-item-section avatar>
          <q-icon name="mdi-help" />
        </q-item-section>
        <q-item-section>Help</q-item-section>
      </q-item>

      <q-item
        clickable
        v-close-popup
        @click="openFeedbackDialog()"
      >
        <q-item-section avatar>
          <q-icon name="mdi-message-text" />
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
          <q-icon name="mdi-logout" />
        </q-item-section>
        <q-item-section>Logout</q-item-section>
      </q-item>
    </q-list>
  </q-menu>
</template>

<script setup lang="ts">
import { logout } from 'src/code/areas/auth/logout';
import { selfUserName } from 'src/code/self-user-name';
import { multiModePath } from 'src/code/utils/misc';
import { openFeedbackDialog } from 'src/code/utils/open-feedback-dialog';
import ThemeOptions from 'src/components/ThemeOptions.vue';
</script>
