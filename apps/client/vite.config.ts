import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

import tailwindcss from '@tailwindcss/vite';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

import { defineEnv, loadEnv } from './scripts/env.mjs';

const path = (relative: string) =>
  fileURLToPath(new URL(relative, import.meta.url));

// Three uses: the dev server (an app that starts empty), the files browsers
// download (`build:client`), and the same app for Node (`build:server`), with
// which scripts/prerender.mjs writes the public pages.
export default defineConfig(({ command, isSsrBuild }) => {
  const production = command === 'build';
  const server = isSsrBuild === true;

  return {
    define: defineEnv({ server, production }),

    plugins: [vue(), tailwindcss()],

    resolve: {
      // One Vue, even when a workspace package resolves its own copy: a
      // computed from one copy does not track the data of the other
      dedupe: ['vue'],

      alias: [
        { find: /^src\//, replacement: `${path('./src')}/` },

        // lodash is CommonJS, so the browser got all of it (72 kB, 27 kB
        // gzipped, on every page) for the dozen functions used. lodash-es is
        // the same code as modules that the build can trim. The sources keep
        // importing 'lodash' (the shared packages do too, and its types are
        // the ones used). An absolute file: the shared packages that import
        // 'lodash' do not have lodash-es among their own dependencies.
        {
          find: /^lodash$/,
          replacement: createRequire(import.meta.url).resolve('lodash-es'),
        },
      ],
    },

    server: {
      host: '0.0.0.0',
      // CLIENT_PORT is also what the Workers allow in CORS (CLIENT_URL), so the
      // dev server must use exactly it
      port: Number(loadEnv().CLIENT_PORT) || 60379,
      strictPort: true,
    },

    ssr: {
      // The server bundle is an ES module: bundling lodash-es keeps its many
      // small files out of Node's lookups
      noExternal: ['lodash-es'],
    },

    build: {
      // Every control on one page (src/ui-kit), only where it is asked for: it
      // is not part of the site. The dev server has it at /ui-kit.html
      rollupOptions:
        process.env.UI_KIT && !server
          ? { input: [path('./index.html'), path('./ui-kit.html')] }
          : {},

      target: server
        ? 'node22'
        : ['es2019', 'edge88', 'firefox78', 'chrome87', 'safari13.1'],

      // Which files each component needs, for the preloads of the rendered pages
      ssrManifest: !server,

      modulePreload: { polyfill: false },

      // To read the positions in the error reports (`error-report.ts`). Not
      // linked from the files; the sources are public anyway
      sourcemap: 'hidden',

      chunkSizeWarningLimit: 2000,
    },
  };
});
