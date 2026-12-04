<template>
  <q-page style="display: flex; flex-direction: column">
    <ResponsiveContainer
      style="
        margin-top: 48px;
        margin-bottom: 150px;
        flex: 1;
        display: flex;
        flex-direction: column;
      "
    >
      <div
        class="row"
        style="flex: 1"
      >
        <div class="d-none d-lg-block col-3">
          <q-list
            style="position: sticky"
            :style="{ top: `${uiStore().headerHeight + 56}px` }"
          >
            <q-item
              style="height: 40px"
              clickable
              :to="{ name: 'account/general' }"
            >
              <q-item-section avatar>
                <q-icon name="mdi-cog" />
              </q-item-section>
              <q-item-section>General</q-item-section>
            </q-item>

            <q-item
              style="height: 40px"
              clickable
              :to="{ name: 'account/billing' }"
            >
              <q-item-section avatar>
                <q-icon name="mdi-cash-multiple" />
              </q-item-section>
              <q-item-section>Billing</q-item-section>
            </q-item>

            <q-item
              style="height: 40px"
              clickable
              :to="{ name: 'account/security' }"
            >
              <q-item-section avatar>
                <q-icon name="mdi-shield" />
              </q-item-section>
              <q-item-section>Security</q-item-section>
            </q-item>
          </q-list>
        </div>

        <div class="col-12 col-lg-9 page-content">
          <router-view />
        </div>
      </div>
    </ResponsiveContainer>
  </q-page>
</template>

<script setup lang="ts"></script>

<style lang="scss" scoped>
// One accent button per section: the form's submit. The others are quiet.
.page-content :deep() {
  h5 {
    font-size: 1.125rem;
    font-weight: 600;
    letter-spacing: -0.01em;
  }

  .q-btn.bg-primary:not([type='submit']) {
    border: 1px solid var(--input);
    background-color: transparent !important;
    color: var(--foreground) !important;

    &:hover {
      background-color: var(--hover) !important;
    }
  }
}

.page-content {
  position: relative;

  display: flex;
  flex-direction: column;

  padding-left: 0;
  padding-top: 20px;

  @media (min-width: $breakpoint-lg-min) {
    padding-left: 36px;
  }
}
</style>
