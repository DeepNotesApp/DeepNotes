<template>
  <footer class="footer">
    <ResponsiveContainer>
      <div class="grid">
        <div class="brand">
          <router-link
            :to="{ name: 'home' }"
            class="logo"
          >
            <BrandLogo :size="24" />

            DeepNotes
          </router-link>

          <p class="copyright">
            © {{ new Date().getFullYear() }} DeepNotes<br />
            <a
              class="mail"
              href="mailto:contact@deepnotes.app"
              >contact@deepnotes.app</a
            >
          </p>
        </div>

        <nav
          v-for="column in COLUMNS"
          :key="column.title"
          class="link-column"
        >
          <h3>{{ column.title }}</h3>

          <template
            v-for="link in column.links"
            :key="link.label"
          >
            <router-link
              v-if="'to' in link"
              :to="{ name: link.to }"
            >
              {{ link.label }}
            </router-link>

            <a
              v-else
              class="external"
              :href="link.href"
            >
              {{ link.label }}
            </a>
          </template>
        </nav>
      </div>
    </ResponsiveContainer>
  </footer>
</template>

<script setup lang="ts">
import BrandLogo from 'src/shared/components/BrandLogo.vue';
import ResponsiveContainer from 'src/shared/components/ResponsiveContainer.vue';
const COLUMNS = [
  {
    title: 'Product',
    links: [
      { label: 'Pricing', to: 'pricing' },
      { label: 'Compare', to: 'compare' },
      { label: 'What it can’t do', to: 'limits' },
      { label: 'Whitepaper', to: 'whitepaper' },
    ],
  },
  {
    title: 'Community',
    links: [
      { label: 'Discord', href: 'https://discord.gg/UaF2gPTUPh' },
      { label: 'Reddit', href: 'https://www.reddit.com/r/DeepNotesApp/' },
      { label: 'GitHub', href: 'https://github.com/DeepNotesApp/DeepNotes' },
    ],
  },
  {
    title: 'Legal',
    links: [
      { label: 'Privacy policy', to: 'privacy-policy' },
      { label: 'Terms of service', to: 'terms-of-service' },
    ],
  },
];
</script>

<style scoped>
.footer {
  border-top: 1px solid var(--border);
  background-color: var(--background);
  color: var(--foreground);
}

.grid {
  display: grid;
  gap: 40px 24px;
  padding: 56px 0 48px;
  grid-template-columns: repeat(3, 1fr);
}
.brand {
  grid-column: 1 / -1;
}

@media (min-width: 768px) {
  .grid {
    grid-template-columns: 2fr repeat(3, 1fr);
  }
  .brand {
    grid-column: auto;
  }
}

.logo {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: var(--foreground);
  font-weight: 600;
}

.copyright {
  margin: 12px 0 0;
  color: var(--muted-foreground);
  font-size: var(--text-sm);
  line-height: 1.7;
}

.link-column {
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: var(--text-sm);
}
.link-column h3 {
  margin: 0 0 4px;
  font-size: var(--text-sm);
  font-weight: 600;
}
.mail {
  color: var(--muted-foreground);
}
.mail:hover {
  color: var(--foreground);
}

.link-column a {
  color: var(--muted-foreground);
}
.link-column a:hover {
  color: var(--foreground);
}
</style>
