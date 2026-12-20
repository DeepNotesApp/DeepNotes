<template>
  <q-page style="font-size: 16px; margin-top: 150px; margin-bottom: 150px">
    <ResponsiveContainer class="max-w-300">
      <h1 class="display-title left">
        DeepNotes compared with Obsidian, Heptabase, Milanote and Anytype
      </h1>

      <Gap class="h-6" />

      <div class="prose">
        <p>
          These are the tools people most often weigh DeepNotes against when
          they want notes laid out in space, notes inside notes, or notes the
          service cannot read. This page compares what each can do, feature by
          feature, and says where each one is the better choice.
        </p>

        <p>
          It is written by DeepNotes’ maintainer, so read it with that in mind.
          To keep it fair, each statement about another product comes from that
          product’s own pages, which you can open from the cell. Their pages
          were read on {{ READ_ON }}. “Not stated” means we did not find it on
          the pages we read. It does not mean the product cannot do it.
        </p>

        <p>
          Prices are not compared: they change, and the pages show them
          differently.
          <template
            v-for="(product, index) in PRODUCTS"
            :key="product.id"
          >
            <a
              :href="product.pricingUrl"
              :target="product.id === 'deepnotes' ? undefined : '_blank'"
              rel="noopener"
              >{{ product.name }}</a
            >{{ index < PRODUCTS.length - 1 ? ', ' : '.' }}
          </template>
        </p>
      </div>

      <Gap class="h-8" />

      <div
        class="table-wrapper"
        tabindex="0"
        role="region"
        aria-label="Feature comparison table, scrolls sideways on narrow screens"
      >
        <table>
          <caption class="sr-only">
            Feature comparison of DeepNotes, Obsidian, Heptabase, Milanote and
            Anytype
          </caption>

          <thead>
            <tr>
              <th scope="col">Feature</th>
              <th
                v-for="product in PRODUCTS"
                :key="product.id"
                scope="col"
              >
                {{ product.name }}
                <div class="summary">{{ product.summary }}</div>
              </th>
            </tr>
          </thead>

          <tbody>
            <tr
              v-for="id in FEATURE_IDS"
              :key="id"
            >
              <th scope="row">
                {{ FEATURES[id].label }}
                <div class="summary">{{ FEATURES[id].question }}</div>
              </th>

              <td
                v-for="product in PRODUCTS"
                :key="product.id"
              >
                <span
                  class="verdict"
                  :class="`verdict-${product.cells[id].verdict}`"
                  >{{ VERDICT_LABELS[product.cells[id].verdict] }}</span
                >

                {{ product.cells[id].text }}

                <a
                  v-if="product.cells[id].source"
                  :href="product.cells[id].source"
                  target="_blank"
                  rel="noopener"
                  class="source"
                  :aria-label="`Source for ${product.name}: ${FEATURES[id].label}`"
                  >source</a
                >
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <Gap class="h-14" />

      <div class="prose">
        <h2>When another tool is the better choice</h2>

        <template
          v-for="choice in BETTER_CHOICES"
          :key="choice.productId"
        >
          <h3>{{ nameOf(choice.productId) }}</h3>

          <p><b>Pick it if:</b></p>
          <ul>
            <li
              v-for="reason in choice.them"
              :key="reason"
            >
              {{ reason }}
            </li>
          </ul>

          <p>
            <b>Pick DeepNotes instead if:</b>
          </p>
          <ul>
            <li
              v-for="reason in choice.us"
              :key="reason"
            >
              {{ reason }}
            </li>
          </ul>
        </template>

        <h2>The short version</h2>

        <p>
          DeepNotes is for people who think spatially and want the service
          unable to read what they write: notes inside notes on an infinite
          canvas, encrypted in the browser, with realtime collaboration. It
          gives up offline editing, search across pages, apps and plugins to get
          there, and the
          <router-link :to="{ name: 'limits' }"
            >list of what it can’t do</router-link
          >
          is public. If those matter more to you than encryption, the tools
          above serve you better.
        </p>

        <p>
          Curious?
          <router-link :to="{ name: 'register' }">Try it free</router-link>, or
          read how the encryption works in the
          <router-link :to="{ name: 'whitepaper' }">whitepaper</router-link>.
          Something here out of date or unfair? Write to
          <a href="mailto:contact@deepnotes.app">contact@deepnotes.app</a>.
        </p>
      </div>
    </ResponsiveContainer>
  </q-page>
</template>

<script setup lang="ts">
import Gap from 'src/shared/components/Gap.vue';
import ResponsiveContainer from 'src/shared/components/ResponsiveContainer.vue';
import { jsonLdScript } from 'src/shared/utils/social-meta';
import { useMeta } from 'src/shared/utils/use-meta';

import { article } from '../structured-data';
import { BETTER_CHOICES } from './better-choice';
import {
  FEATURE_IDS,
  FEATURES,
  PRODUCTS,
  READ_ON,
  VERDICT_LABELS,
} from './compare-data';

const title = 'DeepNotes vs Obsidian, Heptabase, Milanote, Anytype';
const description =
  'A feature-by-feature comparison of DeepNotes with Obsidian, Heptabase, Milanote and Anytype, sourced from their own pages, and when each is the better choice.';

function nameOf(productId: string) {
  return PRODUCTS.find((product) => product.id === productId)?.name ?? '';
}

useMeta(
  () => ({
    title,

    meta: {
      description: { name: 'description', content: description },
    },

    script: jsonLdScript(
      'article',
      article({
        path: '/compare',
        headline: title,
        description,
        datePublished: READ_ON,
      }),
    ),
  }),
  { type: 'article' },
);
</script>

<style scoped>
.table-wrapper {
  overflow-x: auto;
  border: 1px solid var(--border);
  border-radius: 12px;
}

table {
  border-collapse: separate;
  border-spacing: 0;
  width: 100%;
  min-width: 1080px;
  font-size: 14px;
  line-height: 1.5;
}

th,
td {
  padding: 10px 12px;
  border-bottom: 1px solid var(--border);
  vertical-align: top;
  text-align: left;
}

tbody tr:last-child th,
tbody tr:last-child td {
  border-bottom: 0;
}

thead th {
  position: sticky;
  top: 0;
  background: var(--background);
}

/* The feature stays in view while the products scroll sideways */
th[scope='row'],
thead th:first-child {
  position: sticky;
  left: 0;
  z-index: 1;
  width: 150px;
  min-width: 150px;
  background: var(--background);
  font-weight: 650;
}

.summary {
  margin-top: 2px;
  font-size: 12.5px;
  font-weight: 400;
  color: var(--muted-foreground);
}

.verdict {
  display: inline-block;
  margin-right: 4px;
  padding: 0 6px;
  border: 1px solid var(--border);
  border-radius: 4px;
  font-size: 12px;
  font-weight: 650;
  white-space: nowrap;
}

/* Words carry the meaning; the weight of the border only helps */
.verdict-yes {
  border-color: var(--foreground);
}

.verdict-not-stated {
  font-weight: 500;
  color: var(--muted-foreground);
}

.source {
  margin-left: 4px;
  font-size: 12.5px;
  white-space: nowrap;
}
</style>
