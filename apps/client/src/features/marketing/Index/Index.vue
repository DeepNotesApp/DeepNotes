<template>
  <q-page>
    <ResponsiveContainer>
      <!-- Hero -->
      <section class="hero">
        <Badge>Open source · End-to-end encrypted</Badge>

        <h1 class="hero-title">Private notes on an infinite canvas</h1>

        <p class="hero-text">
          Put notes inside notes, connect them with arrows, and give any of them
          a page of its own. Your notes are encrypted in your browser before
          they are sent.
        </p>

        <div
          v-if="!authStore().loggedIn"
          class="hero-actions"
        >
          <Button
            :as="RouterLink"
            size="lg"
            :to="{ name: 'register' }"
          >
            Get started for free
          </Button>

          <Button
            :as="RouterLink"
            variant="ghost"
            size="lg"
            :to="{ name: 'compare' }"
          >
            Compare with other apps
          </Button>
        </div>

        <p
          v-if="!authStore().loggedIn"
          class="hero-note"
        >
          Free for up to {{ maxFreePages }} pages. No card needed, nothing to
          install.
        </p>

        <div class="window hero-window">
          <ThemedImage
            base="/screenshots/canvas"
            alt="A product roadmap as a mind map of formatted, connected notes"
            :width="2880"
            :height="1800"
          />
        </div>
      </section>

      <!-- Features -->
      <section class="section">
        <h2 class="section-title">Notes, arrows and pages</h2>

        <p class="section-text">
          That is all there is to learn. The structure comes from how you
          arrange and link them.
        </p>

        <FeatureGrid />
      </section>

      <!-- Notes -->
      <section class="section showcase">
        <div class="showcase-text">
          <h2 class="section-title left">Simple, yet powerful notes</h2>

          <p class="section-text left">
            Double-click (or double-tap) to create a note and start typing.
            Format text with headings, lists, checklists, code and highlights,
            then move, resize and colorize your notes.
          </p>
        </div>

        <div class="window">
          <ThemedImage
            base="/screenshots/notes"
            alt="Research notes with headings, lists, a quote and a checklist"
            :width="2880"
            :height="1800"
          />
        </div>
      </section>

      <!-- Containers -->
      <section class="section showcase reverse">
        <div class="showcase-text">
          <h2 class="section-title left">Notes inside notes</h2>

          <p class="section-text left">
            Turn any note into a container and put other notes inside it. Build
            boards, outlines and diagrams, as many levels deep as you need, and
            collapse what you are not using.
          </p>
        </div>

        <div class="window">
          <ThemedImage
            base="/screenshots/boards"
            alt="A sprint board whose columns are containers holding notes"
            :width="2880"
            :height="1800"
          />
        </div>
      </section>

      <!-- Use cases -->
      <section class="section">
        <h2 class="section-title">Made for how you think</h2>

        <ul class="use-cases">
          <Card
            v-for="useCase in USE_CASES"
            :key="useCase.title"
            as="li"
            class="use-case"
          >
            <h3 class="use-case-title">{{ useCase.title }}</h3>

            <p class="use-case-text">{{ useCase.text }}</p>
          </Card>
        </ul>
      </section>

      <!-- What people would rather know before than after -->
      <section class="section">
        <h2 class="section-title">Before you sign up</h2>

        <ul class="use-cases facts">
          <Card
            v-for="fact in FACTS"
            :key="fact.title"
            as="li"
            class="use-case"
          >
            <h3 class="use-case-title">{{ fact.title }}</h3>

            <p class="use-case-text">{{ fact.text }}</p>

            <router-link
              :to="{ name: fact.link.to }"
              class="mt-3 inline-block text-sm font-medium underline underline-offset-2"
            >
              {{ fact.link.label }}
            </router-link>
          </Card>
        </ul>
      </section>

      <section
        v-if="!authStore().loggedIn"
        class="section closing"
      >
        <h2 class="section-title">Start with one note</h2>

        <Button
          :as="RouterLink"
          size="lg"
          :to="{ name: 'register' }"
        >
          Get started for free
        </Button>
      </section>
    </ResponsiveContainer>
  </q-page>
</template>

<script setup lang="ts">
import { maxFreePages } from '@deeplib/misc';
import { authStore } from 'src/core/stores';
import ResponsiveContainer from 'src/shared/components/ResponsiveContainer.vue';
import ThemedImage from 'src/shared/components/ThemedImage.vue';
import Badge from 'src/shared/ui/badge/Badge.vue';
import Button from 'src/shared/ui/button/Button.vue';
import Card from 'src/shared/ui/card/Card.vue';
import { jsonLdScript, SITE_DESCRIPTION } from 'src/shared/utils/social-meta';
import { useMeta } from 'src/shared/utils/use-meta';
import { RouterLink } from 'vue-router';

import { PLANS } from '../Pricing/plans';
import { softwareApplication } from '../structured-data';
import FeatureGrid from './FeatureGrid.vue';

// The title and description are the whole app's (App.vue)
useMeta(() => ({
  script: jsonLdScript(
    'software-application',
    softwareApplication({ description: SITE_DESCRIPTION, plans: PLANS }),
  ),
}));

const USE_CASES = [
  { title: 'Mind maps', text: 'Branch ideas outward from a single note.' },
  { title: 'Diagrams', text: 'Connect notes with arrows, however you like.' },
  { title: 'Kanban boards', text: 'Columns are containers, cards are notes.' },
  {
    title: 'Database diagrams',
    text: 'Tables as notes, relations as arrows.',
  },
  { title: 'Family trees', text: 'Link generations and nest whole branches.' },
  { title: 'Flashcards', text: 'Collapse a note to hide the answer.' },
  { title: 'Cheat sheets', text: 'Keep everything on one canvas.' },
  { title: 'Study notes', text: 'Link topics, then zoom into the details.' },
];

// Each one is explained in docs/ground-truth/{plans,encryption,limits}.md
const FACTS = [
  {
    title: 'Free for your own notes',
    text: `Up to ${maxFreePages} pages, on all your devices. Pro adds unlimited pages, page history and shared groups; everyone in a shared group needs it.`,
    link: { to: 'pricing', label: 'See the plans' },
  },
  {
    title: 'Your password is the key',
    text: 'Nobody can reset it, because nobody else has it. If you forget it, your notes cannot be read again.',
    link: { to: 'whitepaper', label: 'How the encryption works' },
  },
  {
    title: 'It runs in your browser',
    text: 'On computers, phones and tablets, and you can install it from there. It needs a connection: there is no offline editing.',
    link: { to: 'limits', label: 'Everything it can’t do' },
  },
];
</script>

<style lang="scss" scoped>
.hero {
  padding-top: 72px;

  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}

.hero-title {
  margin: 24px 0 0;
  font-size: clamp(2.5rem, 6vw, 4rem);
  font-weight: 650;
  line-height: 1.08;
  letter-spacing: -0.035em;
  max-width: 11em;
  text-wrap: balance;
}

.hero-text {
  margin: 20px 0 0;
  max-width: 560px;
  color: var(--muted-foreground);
  font-size: 1.125rem;
  line-height: 1.6;
}

.hero-actions {
  margin-top: 32px;
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  justify-content: center;
}

.hero-note {
  margin: 16px 0 0;
  color: var(--muted-foreground);
  font-size: 0.875rem;
  text-wrap: balance;
}

/* App screenshots sit in a window frame. box-shadow is disabled app-wide
   (App.vue), so the depth comes from a border and a drop-shadow filter. */
.window {
  width: 100%;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: calc(var(--radius) + 4px);
  background: var(--card);
  filter: drop-shadow(
    0 24px 48px color-mix(in srgb, var(--foreground) 10%, transparent)
  );
}

.hero-window {
  margin-top: 56px;
}

/* A whole desktop window is unreadable at the width of a phone: show the canvas
   in the middle of the picture, without the sidebars. Pressing the picture still
   opens all of it. */
@media (max-width: $breakpoint-sm-max) {
  .window :deep(img) {
    aspect-ratio: 14 / 15;
    object-fit: cover;
  }
}

.section {
  margin-top: 128px;

  // Room before the footer, whichever section ends the page
  &:last-child {
    margin-bottom: 128px;
  }
}

.section-title {
  margin: 0;
  text-align: center;
  font-size: clamp(1.75rem, 3.6vw, 2.5rem);
  font-weight: 650;
  line-height: 1.15;
  letter-spacing: -0.03em;

  &.left {
    text-align: left;
  }
}

.section-text {
  margin: 14px auto 40px;
  max-width: 520px;
  text-align: center;
  color: var(--muted-foreground);
  font-size: 1.0625rem;
  line-height: 1.6;

  &.left {
    margin-left: 0;
    text-align: left;
  }
}

.showcase {
  display: grid;
  gap: 40px;
  align-items: center;

  @media (min-width: $breakpoint-lg-min) {
    grid-template-columns: 340px 1fr;
    gap: 56px;
  }

  .section-text {
    margin-bottom: 0;
  }

  // The picture first, then the text
  &.reverse {
    @media (min-width: $breakpoint-lg-min) {
      grid-template-columns: 1fr 340px;

      .showcase-text {
        order: 2;
      }
    }
  }
}

.use-cases {
  list-style: none;
  margin: 40px 0 0;
  padding: 0;
  display: grid;
  gap: 16px;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
}

.facts {
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
}

.use-case {
  padding: 20px;
}
.use-case-title {
  margin: 0 0 4px;
  font-size: 1rem;
  font-weight: 600;
}
.use-case-text {
  margin: 0;
  color: var(--muted-foreground);
  font-size: 0.9375rem;
  line-height: 1.5;
}

.closing {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 28px;
}
</style>
