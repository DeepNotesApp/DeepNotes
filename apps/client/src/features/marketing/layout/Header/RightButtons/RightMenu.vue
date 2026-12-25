<template>
  <template v-if="uiStore().loggedIn || uiStore().width < BREAKPOINT_LG_MIN">
    <Menu align="end">
      <template #trigger>
        <IconButton
          :icon="uiStore().loggedIn ? 'mdi-account' : 'mdi-menu'"
          aria-label="Menu"
          class="ml-1 md:ml-2"
        />
      </template>

      <template v-if="uiStore().loggedIn">
        <ListItem>
          <ListItemSection class="font-bold">
            <ListItemLabel>
              {{ selfUserEmail().get() }}
            </ListItemLabel>
          </ListItemSection>
        </ListItem>

        <Separator />
      </template>

      <template
        v-if="!uiStore().loggedIn && uiStore().width < BREAKPOINT_MD_MIN"
      >
        <ListItem
          clickable
          :to="{ name: 'login' }"
        >
          <ListItemSection avatar>
            <AppIcon name="mdi-login" />
          </ListItemSection>
          <ListItemSection>Log in</ListItemSection>
        </ListItem>

        <ListItem
          clickable
          :to="{ name: 'register' }"
        >
          <ListItemSection avatar>
            <AppIcon name="mdi-account-plus" />
          </ListItemSection>
          <ListItemSection>Sign up</ListItemSection>
        </ListItem>
      </template>

      <template v-if="uiStore().loggedIn">
        <ListItem
          clickable
          :to="{ name: 'account/general' }"
        >
          <ListItemSection avatar>
            <AppIcon name="mdi-account" />
          </ListItemSection>
          <ListItemSection>Account settings</ListItemSection>
        </ListItem>
      </template>

      <template v-if="uiStore().width < BREAKPOINT_LG_MIN">
        <ListItem
          clickable
          :to="{ name: 'pricing' }"
        >
          <ListItemSection avatar>
            <AppIcon name="mdi-currency-usd" />
          </ListItemSection>
          <ListItemSection>Pricing</ListItemSection>
        </ListItem>

        <ListItem
          clickable
          :to="{ name: 'compare' }"
        >
          <ListItemSection avatar>
            <AppIcon name="mdi-table-column" />
          </ListItemSection>
          <ListItemSection>Compare</ListItemSection>
        </ListItem>

        <ListItem
          clickable
          :to="{ name: 'whitepaper' }"
        >
          <ListItemSection avatar>
            <AppIcon name="mdi-file-document" />
          </ListItemSection>
          <ListItemSection>Whitepaper</ListItemSection>
        </ListItem>
      </template>

      <ListItem
        v-if="uiStore().width < BREAKPOINT_MD_MIN"
        data-keep-open
      >
        <ListItemSection avatar>
          <AppIcon name="mdi-theme-light-dark" />
        </ListItemSection>
        <ListItemSection>Theme</ListItemSection>
        <ListItemSection side>
          <ThemeSegments />
        </ListItemSection>
      </ListItem>

      <ListItem
        clickable
        @click="openFeedbackDialog()"
      >
        <ListItemSection avatar>
          <AppIcon name="mdi-message-text" />
        </ListItemSection>
        <ListItemSection>Give feedback</ListItemSection>
      </ListItem>

      <template v-if="uiStore().loggedIn">
        <ListItem
          clickable
          @click="logout()"
        >
          <ListItemSection avatar>
            <AppIcon name="mdi-logout" />
          </ListItemSection>
          <ListItemSection>Logout</ListItemSection>
        </ListItem>
      </template>
    </Menu>
  </template>
</template>

<script setup lang="ts">
import { BREAKPOINT_LG_MIN, BREAKPOINT_MD_MIN } from '@stdlib/misc';
import { selfUserEmail } from 'src/core/self-user-name';
import { uiStore } from 'src/core/stores';
import { logout } from 'src/features/auth/logout';
import { openFeedbackDialog } from 'src/features/feedback/open-feedback-dialog';
import AppIcon from 'src/shared/components/AppIcon.vue';
import ThemeSegments from 'src/shared/components/ThemeSegments.vue';
import IconButton from 'src/shared/ui/button/IconButton.vue';
import ListItem from 'src/shared/ui/list/ListItem.vue';
import ListItemLabel from 'src/shared/ui/list/ListItemLabel.vue';
import ListItemSection from 'src/shared/ui/list/ListItemSection.vue';
import { Menu } from 'src/shared/ui/menu';
import { Separator } from 'src/shared/ui/separator';
</script>
