<template>
  <div>
    <ResponsiveContainer>
      <div class="account">
        <h1 class="display-title">Account</h1>

        <nav
          class="tabs"
          aria-label="Account sections"
        >
          <router-link
            v-for="tab in TABS"
            :key="tab.name"
            :to="{ name: tab.name }"
            class="tab"
            active-class="active"
          >
            <AppIcon :name="tab.icon" />
            {{ tab.label }}
          </router-link>
        </nav>

        <div
          class="content"
          data-quiet-buttons
        >
          <router-view />
        </div>
      </div>
    </ResponsiveContainer>
  </div>
</template>

<script setup lang="ts">
import AppIcon from 'src/shared/components/AppIcon.vue';
import ResponsiveContainer from 'src/shared/components/ResponsiveContainer.vue';
const TABS = [
  { name: 'account/general', label: 'General', icon: 'mdi-cog' },
  { name: 'account/billing', label: 'Billing', icon: 'mdi-cash-multiple' },
  { name: 'account/security', label: 'Security', icon: 'mdi-shield' },
];
</script>

<style lang="scss" scoped>
.account {
  max-width: 680px;
  margin: 0 auto;
  padding: 64px 0 128px;
}

.display-title {
  text-align: left;
  font-size: var(--text-3xl);
}

.tabs {
  display: flex;
  gap: 4px;
  margin-top: 24px;
  border-bottom: 1px solid var(--border);
}

.tab {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-bottom: -1px;
  padding: 8px 12px;
  border-bottom: 2px solid transparent;
  color: var(--muted-foreground);
  font-size: var(--text-sm);
  font-weight: 500;
  text-decoration: none;

  &:hover {
    color: var(--foreground);
  }
  &.active {
    border-bottom-color: var(--foreground);
    color: var(--foreground);
  }
}

.content {
  position: relative;
  margin-top: 32px;
}
</style>
