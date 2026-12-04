<template>
  <q-page>
    <ResponsiveContainer>
      <!-- Hero -->
      <section class="hero">
        <Badge>Open source · End-to-end encrypted</Badge>

        <h1 class="hero-title">Dive into your<br />note universe</h1>

        <p class="hero-text">
          An infinite canvas for your notes, with deep nesting and realtime
          collaboration. Encrypted on your device, so only you can read it.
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
            :to="{ name: 'whitepaper' }"
          >
            Read the whitepaper
          </Button>
        </div>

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
        <h2 class="section-title">Everything a note universe needs</h2>

        <p class="section-text">
          Simple to start, with room to grow from a single note to a whole
          knowledge base.
        </p>

        <FeatureGrid />
      </section>

      <!-- Notes -->
      <section class="section showcase">
        <div class="showcase-text">
          <h2 class="section-title left">Simple, yet powerful notes</h2>

          <p class="section-text left">
            Double-click to create a note and start typing. Format text with
            headings, lists, checklists, code and highlights, then move, resize
            and colorize your notes.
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
            boards, outlines and diagrams that you can zoom into, level by
            level.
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

      <!-- Pricing -->
      <section class="section">
        <h2 class="section-title">Plans</h2>

        <p class="section-text">Start for free. Upgrade when you need more.</p>

        <div class="toggle">
          <BillingFrequencyToggle v-model="billingFrequency" />
        </div>

        <PricingPlans :billing-frequency="billingFrequency">
          <template #default="{ plan }">
            <Button
              :as="RouterLink"
              :variant="plan.id === 'pro' ? 'default' : 'outline'"
              :to="
                authStore().loggedIn
                  ? { name: 'pricing' }
                  : {
                      name: 'register',
                      query: plan.id === 'pro' ? { plan: 'pro' } : {},
                    }
              "
            >
              {{
                authStore().loggedIn
                  ? 'See details'
                  : plan.id === 'pro'
                  ? 'Get Pro'
                  : 'Get started'
              }}
            </Button>
          </template>
        </PricingPlans>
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

      <section
        v-if="!authStore().loggedIn"
        class="section closing"
      >
        <h2 class="section-title">Ready to dive in?</h2>

        <Button
          :as="RouterLink"
          size="lg"
          :to="{ name: 'register' }"
        >
          Get started - It's free!
        </Button>
      </section>
    </ResponsiveContainer>
  </q-page>
</template>

<script setup lang="ts">
import Badge from 'src/ui/badge/Badge.vue';
import Card from 'src/ui/card/Card.vue';
import Button from 'src/ui/button/Button.vue';
import { RouterLink } from 'vue-router';

import PricingPlans from '../Pricing/PricingPlans.vue';
import FeatureGrid from './FeatureGrid.vue';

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

const billingFrequency = ref<'monthly' | 'yearly'>('monthly');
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

.toggle {
  display: flex;
  justify-content: center;
  margin-bottom: 40px;
}

.use-cases {
  list-style: none;
  margin: 40px 0 0;
  padding: 0;
  display: grid;
  gap: 16px;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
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
