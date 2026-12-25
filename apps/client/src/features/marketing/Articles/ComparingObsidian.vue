<template>
  <q-page style="font-size: 16px; margin-top: 150px; margin-bottom: 150px">
    <ResponsiveContainer class="max-w-250">
      <h1 class="display-title left">Comparing Obsidian and DeepNotes</h1>

      <Gap class="h-1" />

      <div
        style="
          color: color-mix(in srgb, var(--foreground) 70%, transparent);
          font-size: 14px;
        "
      >
        Dec 17, 2023
      </div>

      <Gap class="h-6" />

      <p
        class="rounded-md border border-border p-3"
        style="font-size: 14px"
      >
        This article is from December 2023 and has not been kept up to date. For
        a current comparison, with every statement about other products linked
        to their own pages, see
        <router-link :to="{ name: 'compare' }"
          >DeepNotes compared with Obsidian, Heptabase, Milanote and
          Anytype</router-link
        >.
      </p>

      <Gap class="h-8" />

      <div class="prose">
        <p>
          <b>Obsidian</b> is a note-taking application first released by Shida
          Li and Erica Xu in 2020 that works with Markdown files. It is similar
          to DeepNotes, especially after the introduction of Obsidian Canvas in
          2022.
        </p>

        <p>
          Both are designed for deep interlinking and nesting of notes. But,
          while Obsidian focuses on adaptability, DeepNotes is more opinionated
          in its approach.
        </p>

        <p>Here is a detailed comparison of their features:</p>

        <Gap class="h-18" />
      </div>

      ✅ Win <InlineGap class="w-1" /> ✴️ Neutral <InlineGap class="w-1" /> ❌
      Loss

      <Gap class="h-3" />

      <table>
        <tbody>
          <tr>
            <th class="w-50">Features</th>
            <th class="w-100">Obsidian</th>
            <th class="w-100">DeepNotes</th>
          </tr>

          <tr>
            <td class="font-bold">Open source</td>
            <td>❌ Obsidian is not open source.</td>
            <td>
              ✅ DeepNotes is fully open source. Its code is available
              <a
                href="https://github.com/DeepNotesApp/DeepNotes"
                target="_blank"
              >
                here</a
              >.
            </td>
          </tr>

          <tr>
            <td class="font-bold">Extensibility</td>
            <td>✅ Obsidian has support for extensibility through plugins.</td>
            <td>❌ DeepNotes doesn't support extensions.</td>
          </tr>

          <tr>
            <td class="font-bold">Canvas flexibility</td>
            <td>
              ❌ Notes that can be colored and linked with arrows, but can't be
              nested or collapsed. (With plugins maybe?)
            </td>
            <td>
              ✅ DeepNotes offers very flexible notes as a differentiator. Each
              note can have a head and a body, and can also be nested,
              collapsed, colored and linked with arrows.
            </td>
          </tr>

          <tr>
            <td class="font-bold">Page navigation</td>
            <td>
              ✴️ Obsidian allows to navigate through its pages using the file
              system, links between pages, or through file search.
            </td>
            <td>
              ✴️ One of the differentiators of DeepNotes is its unique page
              navigation system, which keeps track of the last path taken to
              reach each page. This allows the user to automatically build their
              page hierarchy by simply creating and navigating through their
              pages.
            </td>
          </tr>

          <tr>
            <td class="font-bold">
              WYSIWYG<br />(What You See Is What You Get)
            </td>
            <td>
              ❌ Obsidian Canvas isn't WYSIWYG (With plugins maybe?). What you
              see during editing differs from the final visual product. Obsidian
              (non-canvas) is WYSIWYG though.
            </td>
            <td>
              ✅ DeepNotes is WYSIWYG. What you see during editing is the final
              visual product.
            </td>
          </tr>

          <tr>
            <td class="font-bold">Offline editing</td>
            <td>✅ Obsidian supports note editing while offline.</td>
            <td>
              ❌ DeepNotes currently doesn't support note editing while offline.
              This is due to technical challenges regarding data
              synchronization.
            </td>
          </tr>

          <tr>
            <td class="font-bold">Realtime collaboration</td>
            <td>
              ❌ Obsidian doesn't support realtime collaboration. The closest
              thing available is file syncing, but you must be careful with
              conflicts and data loss. Syncing takes a few seconds to complete.
            </td>
            <td>
              ✅ DeepNotes supports true realtime collaboration. Users editing
              the same page can see each other's names and what they're doing.
            </td>
          </tr>

          <tr>
            <td class="font-bold">Text search</td>
            <td>
              ✅ Obsidian offers high performance text search across all pages,
              possible thanks to its offline-first approach.
            </td>
            <td>
              ❌ DeepNotes currently only offers text search within the current
              page.
            </td>
          </tr>

          <tr>
            <td class="font-bold">Pricing</td>
            <td>
              ✴️ Obsidian is free for the base product. It offers two paid
              add-ons: Obsidian Sync and Obsidian Publish, each separately
              costing $8/year or $10/month.
            </td>
            <td>
              ✴️ DeepNotes offers 50 personal pages for free. It has a Pro plan,
              which costs $5/month or $48/year, and offers unlimited pages and
              collaborative groups.
            </td>
          </tr>

          <tr>
            <td class="font-bold">Security</td>
            <td>
              ✅ Obsidian offers end-to-end encryption through Obsidian Sync.
            </td>
            <td>✅ DeepNotes offers end-to-end encryption by default.</td>
          </tr>

          <tr>
            <td class="font-bold">Publishing</td>
            <td>✅ Obsidian supports publishing through Obsidian Publish.</td>
            <td>
              ✅ DeepNotes supports publishing through public groups, which are
              included in the Pro plan.
            </td>
          </tr>

          <tr>
            <td class="font-bold">Graph view</td>
            <td>
              ✅ Obsidian offers a graph view displaying all of its pages.
            </td>
            <td>❌ DeepNotes doesn't offer a graph view.</td>
          </tr>

          <tr>
            <td class="font-bold">Themes</td>
            <td>
              ✅ Obsidian supports light and dark themes by default. It also
              supports themes created by the community.
            </td>
            <td>
              ✅ DeepNotes supports light and dark themes, and can follow your
              system.
            </td>
          </tr>
        </tbody>
      </table>

      <Gap class="h-12" />

      <h2>Conclusion</h2>

      <Gap class="h-4" />

      <div class="max-w-150">
        <p>
          Obsidian and DeepNotes are both great note-taking and personal
          knowledge management apps. Each is really good at what it does.
          Obsidian is great at managing and linking information utilizing
          Markdown files, canvases, and its plugin ecosystem, while DeepNotes
          has a canvas-first approach, and innovates with its page navigation
          system and extremely flexible notes.
        </p>

        <p>
          Ultimately, the choice between Obsidian and DeepNotes boils down to
          personal preference and the specific features that align with your
          workflow and note-taking style.
        </p>

        <Gap class="h-10.5" />

        <p>
          If you're interested in exploring DeepNotes, you can
          <router-link :to="{ name: 'register' }">try it for free</router-link>.
        </p>
      </div>
    </ResponsiveContainer>
  </q-page>
</template>

<script setup lang="ts">
import Gap from 'src/shared/components/Gap.vue';
import InlineGap from 'src/shared/components/InlineGap.vue';
import ResponsiveContainer from 'src/shared/components/ResponsiveContainer.vue';
import { jsonLdScript } from 'src/shared/utils/social-meta';
import { useMeta } from 'src/shared/utils/use-meta';

import { article } from '../structured-data';

const title = 'Comparing Obsidian and DeepNotes';
const description =
  'A detailed comparison of Obsidian and DeepNotes, two note-taking apps with a focus on deep interlinking and nesting of notes.';

useMeta(
  () => ({
    title,

    meta: {
      description: { name: 'description', content: description },
    },

    script: jsonLdScript(
      'article',
      article({
        path: '/articles/comparing-obsidian',
        headline: title,
        description,
        // The date shown at the top of the page
        datePublished: '2023-12-17',
      }),
    ),
  }),
  { type: 'article' },
);
</script>

<style lang="scss" scoped>
table {
  border-collapse: collapse;

  width: 100%;

  th,
  td {
    padding: 5px 8px;
    border: 1px solid color-mix(in srgb, var(--foreground) 20%, transparent);

    vertical-align: top;
  }
}
</style>
