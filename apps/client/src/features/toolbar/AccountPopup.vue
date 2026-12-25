<template>
  <Menu
    align="end"
    class="min-w-60"
  >
    <template #trigger>
      <ToolbarBtn
        tooltip="Account"
        icon="mdi-account"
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

    <ListItem
      clickable
      href="/"
    >
      <ListItemSection avatar>
        <AppIcon name="mdi-home" />
      </ListItemSection>
      <ListItemSection>Go to homepage</ListItemSection>
    </ListItem>

    <template v-if="uiStore().loggedIn">
      <ListItem
        clickable
        href="/account/general"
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
        href="/login"
      >
        <ListItemSection avatar>
          <AppIcon name="mdi-login" />
        </ListItemSection>
        <ListItemSection>Login</ListItemSection>
      </ListItem>

      <ListItem
        clickable
        href="/register"
      >
        <ListItemSection avatar>
          <AppIcon name="mdi-account-plus" />
        </ListItemSection>
        <ListItemSection>Register</ListItemSection>
      </ListItem>
    </template>

    <ListItem data-keep-open>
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
      href="/pricing"
    >
      <ListItemSection avatar>
        <AppIcon name="mdi-currency-usd" />
      </ListItemSection>
      <ListItemSection>Pricing</ListItemSection>
    </ListItem>

    <ListItem
      clickable
      href="/whitepaper"
    >
      <ListItemSection avatar>
        <AppIcon name="mdi-file-document" />
      </ListItemSection>
      <ListItemSection>Whitepaper</ListItemSection>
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

    <ListItem
      v-if="uiStore().loggedIn"
      clickable
      @click="logout()"
    >
      <ListItemSection avatar>
        <AppIcon name="mdi-logout" />
      </ListItemSection>
      <ListItemSection>Logout</ListItemSection>
    </ListItem>
  </Menu>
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
import ToolbarBtn from 'src/shared/components/ToolbarBtn.vue';
import { Menu } from 'src/shared/ui/menu';
import { Separator } from 'src/shared/ui/separator';
</script>
