<template>
  <q-menu
    anchor="bottom right"
    self="top right"
  >
    <div style="min-width: 240px">
      <template v-if="uiStore().loggedIn">
        <ListItem>
          <ListItemSection style="font-weight: bold">
            <ListItemLabel>
              {{ selfUserEmail().get() }}
            </ListItemLabel>
          </ListItemSection>
        </ListItem>

        <Separator />
      </template>

      <ListItem
        clickable
        v-close-popup
        :href="multiModePath('/')"
      >
        <ListItemSection avatar>
          <AppIcon name="mdi-home" />
        </ListItemSection>
        <ListItemSection>Go to homepage</ListItemSection>
      </ListItem>

      <template v-if="uiStore().loggedIn">
        <slot></slot>

        <ListItem
          clickable
          v-close-popup
          :href="multiModePath('/account/general')"
        >
          <ListItemSection avatar>
            <AppIcon name="mdi-account" />
          </ListItemSection>
          <ListItemSection>Account settings</ListItemSection>
        </ListItem>
      </template>

      <template v-else>
        <ListItem
          clickable
          v-close-popup
          :href="multiModePath('/login')"
        >
          <ListItemSection avatar>
            <AppIcon name="mdi-login" />
          </ListItemSection>
          <ListItemSection>Login</ListItemSection>
        </ListItem>

        <ListItem
          clickable
          v-close-popup
          :href="multiModePath('/register')"
        >
          <ListItemSection avatar>
            <AppIcon name="mdi-account-plus" />
          </ListItemSection>
          <ListItemSection>Register</ListItemSection>
        </ListItem>

        <slot></slot>
      </template>

      <ListItem>
        <ListItemSection avatar>
          <AppIcon name="mdi-theme-light-dark" />
        </ListItemSection>
        <ListItemSection>Theme</ListItemSection>
        <ListItemSection side>
          <ThemeSegments />
        </ListItemSection>
      </ListItem>

      <Separator />

      <ListItem
        clickable
        v-close-popup
        :href="multiModePath('/pricing')"
      >
        <ListItemSection avatar>
          <AppIcon name="mdi-currency-usd" />
        </ListItemSection>
        <ListItemSection>Pricing</ListItemSection>
      </ListItem>

      <ListItem
        clickable
        v-close-popup
        :href="multiModePath('/whitepaper')"
      >
        <ListItemSection avatar>
          <AppIcon name="mdi-file-document" />
        </ListItemSection>
        <ListItemSection>Whitepaper</ListItemSection>
      </ListItem>

      <ListItem
        clickable
        v-close-popup
        @click="openFeedbackDialog()"
      >
        <ListItemSection avatar>
          <AppIcon name="mdi-message-text" />
        </ListItemSection>
        <ListItemSection>Give feedback</ListItemSection>
      </ListItem>

      <ListItem
        v-if="uiStore().loggedIn"
        clickable
        v-close-popup
        @click="logout()"
      >
        <ListItemSection avatar>
          <AppIcon name="mdi-logout" />
        </ListItemSection>
        <ListItemSection>Logout</ListItemSection>
      </ListItem>
    </div>
  </q-menu>
</template>

<script setup lang="ts">
import { selfUserEmail } from 'src/core/self-user-name';
import { uiStore } from 'src/core/stores';
import { logout } from 'src/features/auth/logout';
import { openFeedbackDialog } from 'src/features/feedback/open-feedback-dialog';
import AppIcon from 'src/shared/components/AppIcon.vue';
import ListItem from 'src/shared/components/list/ListItem.vue';
import ListItemLabel from 'src/shared/components/list/ListItemLabel.vue';
import ListItemSection from 'src/shared/components/list/ListItemSection.vue';
import ThemeSegments from 'src/shared/components/ThemeSegments.vue';
import { Separator } from 'src/shared/ui/separator';
import { multiModePath } from 'src/shared/utils/misc';
</script>
