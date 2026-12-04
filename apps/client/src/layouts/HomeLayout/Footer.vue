<template>
  <q-footer
    style="
      background-color: var(--card);
      border-top: 1px solid
        color-mix(in srgb, var(--foreground) 15%, transparent);
    "
  >
    <ResponsiveContainer>
      <Gap style="height: 64px" />

      <div class="row">
        <div
          class="footer-section col-12 col-md-3"
          style="margin-top: -2px"
        >
          <router-link :to="{ name: 'home' }">
            <div
              class="footer-header"
              style="display: flex; align-items: center"
            >
              <img
                src="~assets/white-logo-outline.webp"
                style="
                  margin-top: -2px;
                  width: 28px;
                  height: 28px;
                  opacity: 95%;
                "
              />

              <Gap style="width: 4px" />

              <div style="color: var(--foreground); font-size: 17px">
                DeepNotes
              </div>
            </div>
          </router-link>
        </div>

        <div class="footer-section col-4 col-md-3">
          <div class="footer-header">Product</div>

          <router-link
            :to="{ name: 'pricing' }"
            class="footer-item"
          >
            Pricing
          </router-link>

          <router-link
            :to="{ name: 'whitepaper' }"
            class="footer-item"
          >
            Whitepaper
          </router-link>

          <router-link
            :to="{ name: 'help' }"
            class="footer-item"
          >
            Help
          </router-link>
        </div>

        <div class="footer-section col-4 col-md-3">
          <div class="footer-header">Socials</div>

          <a
            class="footer-item"
            href="https://discord.gg/UaF2gPTUPh"
          >
            Discord
          </a>

          <a
            class="footer-item"
            href="https://www.reddit.com/r/DeepNotesApp/"
          >
            Reddit
          </a>

          <a
            class="footer-item"
            href="https://github.com/DeepNotesApp/DeepNotes"
          >
            GitHub
          </a>
        </div>

        <div class="footer-section col-4 col-md-3">
          <div class="footer-header">Legal</div>

          <router-link
            :to="{ name: 'privacy-policy' }"
            class="footer-item"
          >
            Privacy policy
          </router-link>

          <router-link
            :to="{ name: 'terms-of-service' }"
            class="footer-item"
          >
            Terms of service
          </router-link>
        </div>
      </div>

      <Gap style="height: 100px" />

      <q-separator />

      <Gap style="height: 20px" />

      <div style="font-size: 13px; text-align: center">
        @ {{ new Date().getFullYear() }} DeepNotes |
        <a href="mailto:contact@deepnotes.app">contact@deepnotes.app</a>
      </div>

      <Gap style="height: 20px" />
    </ResponsiveContainer>
  </q-footer>
</template>

<style scoped>
.footer-section {
  margin-bottom: 48px;
}
.footer-header {
  font-weight: bold;
  font-size: 15px;
}
.footer-item {
  display: block;

  margin-top: 6px;

  color: var(--muted-foreground) !important;
}
.footer-item:hover {
  color: var(--foreground) !important;
}
</style>
