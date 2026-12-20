/*
 * This file runs in a Node context (it's NOT transpiled by Babel), so use only
 * the ES6 features that are supported by your Node version. https://node.green/
 */

// Configuration for your app
// https://v2.quasar.dev/quasar-cli-vite/quasar-config-js

import tailwindcss from '@tailwindcss/vite';
import dotenv from 'dotenv';
import { createRequire } from 'module';
import path from 'path';
import { fileURLToPath } from 'url';

import { defineConfig } from '#q-app/wrappers';

// Same as hashFNV1a in @stdlib/misc (the dev port depends on it). It is copied
// because this file runs as a plain ES module, where that package's CommonJS
// dependencies cannot be imported by name.
function hashFNV1a(str, seed = 0x811c9dc5) {
  let hval = seed;

  for (let i = 0, l = str.length; i < l; i++) {
    hval ^= str.charCodeAt(i);
    hval +=
      (hval << 1) + (hval << 4) + (hval << 7) + (hval << 8) + (hval << 24);
  }

  return hval >>> 0;
}

const objFromEntries = Object.fromEntries;

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Values are taken as written. What is already set wins over `.env`, which
// wins over the file of the mode
const base = dotenv.config({ path: '../../.env' }).parsed;

dotenv.config({
  path: base?.DEV
    ? base.PRODEV
      ? '../../.env.prodev'
      : '../../.env.dev'
    : '../../.env.prod',
});

const env = objFromEntries(
  Object.entries(process.env).filter(([key]) => /^\w+$/.test(key)),
);

// Whatever is listed here is written into the files that browsers download, so
// never add a secret. Server settings must stay out.
const PUBLIC_ENV = [
  'DEV',
  'STAGING',
  'HOST',
  'CLIENT_PORT',
  'APP_SERVER_URL',
  'REALTIME_SERVER_URL',
  'COLLAB_SERVER_URL',
  'SEND_EMAILS',
  'TURNSTILE_SITE_KEY',
];

const publicEnv = objFromEntries(
  Object.entries(env).filter(([key]) => PUBLIC_ENV.includes(key)),
);

export default defineConfig((ctx) => {
  // CLIENT_PORT is also what the Workers allow in CORS (CLIENT_URL), so the dev
  // server must use exactly it. The hash is only a fallback when it is unset.
  const port =
    Number(env.CLIENT_PORT) ||
    1024 + (Math.abs(hashFNV1a(JSON.stringify(ctx.mode))) % (65536 - 1024));

  console.log(`Port: ${port}`);

  return {
    eslint: {
      // fix: true,
      // include = [],
      // exclude = [],
      // rawOptions = {},
      warnings: true,
      errors: true,
    },

    // https://v2.quasar.dev/quasar-cli-vite/prefetch-feature
    // preFetch: true,

    // app boot file (/src/boot)
    // --> boot files are part of "main.js"
    // https://v2.quasar.dev/quasar-cli-vite/boot-files
    boot: [
      { path: 'errors.client', server: false },
      { path: 'app-state.universal' },
      { path: 'helpers.universal' },
      { path: 'sodium.universal' },
      { path: 'vue.universal' },
      { path: 'pages.universal' },
      { path: 'icons.universal' },

      { path: 'http-headers/disable-cache.universal' },
      { path: 'http-headers/x-frame-options.universal' },
      { path: 'http-headers/referrer-policy.universal' },

      { path: 'array-at-polyfill.client', server: false },
      { path: 'auth.client', server: false },
      { path: 'signup-source.client', server: false },
      { path: 'theme.client', server: false },
      { path: 'ui.client', server: false },
      { path: 'pwa.client', server: false },
    ],

    // https://v2.quasar.dev/quasar-cli-vite/quasar-config-js#css
    css: ['tailwind.css', 'icons.css', 'ui.css'],

    // https://github.com/quasarframework/quasar/tree/dev/extras
    extras: [
      // 'ionicons-v4',
      // 'fontawesome-v6',
      // 'eva-icons',
      // 'themify',
      // 'line-awesome',
      // 'roboto-font-latin-ext', // this or either 'roboto-font', NEVER both!
    ],

    // Full list of options: https://v2.quasar.dev/quasar-cli-vite/quasar-config-js#build
    build: {
      target: {
        browser: ['es2019', 'edge88', 'firefox78', 'chrome87', 'safari13.1'],
        node: 'node16',
      },

      vueRouterMode: 'history', // same URLs as the server-rendered site
      // vueRouterBase,
      // vueDevtools,
      // vueOptionsAPI: false,

      // rebuildCache: true, // rebuilds Vite/linter/etc cache on startup

      // publicPath: '/',
      // analyze: true,
      env: publicEnv,
      // rawDefine: {}
      // ignorePublicFolder: true,
      minify: true,
      // polyfillModulePreload: true,
      // distDir

      extendViteConf(viteConf, { isServer }) {
        // To read the positions in the error reports (`error-report.ts`). Not
        // linked from the files; the sources are public anyway
        viteConf.build ??= {};
        viteConf.build.sourcemap = 'hidden';

        // One Vue, even when a workspace package resolves its own copy: a
        // computed from one copy does not track the data of the other
        viteConf.resolve ??= {};
        viteConf.resolve.dedupe = [...(viteConf.resolve.dedupe ?? []), 'vue'];

        // lodash is CommonJS, so the browser got all of it (72 kB, 27 kB
        // gzipped, on every page) for the dozen functions used. lodash-es is
        // the same code as modules that the build can trim. The sources keep
        // importing 'lodash' (the shared packages do too, and its types are
        // the ones used).
        viteConf.resolve.alias = [
          // An absolute file: the shared packages that import 'lodash' do not
          // have lodash-es among their own dependencies
          {
            find: /^lodash$/,
            replacement: createRequire(import.meta.url).resolve('lodash-es'),
          },
          ...(Array.isArray(viteConf.resolve.alias)
            ? viteConf.resolve.alias
            : Object.entries(viteConf.resolve.alias ?? {}).map(
                ([find, replacement]) => ({ find, replacement }),
              )),
        ];

        if (isServer) {
          // The server bundle is an ES module: bundling lodash-es keeps its
          // many small files out of the server's node_modules lookups.
          viteConf.ssr ??= {};
          viteConf.ssr.noExternal = [
            ...(Array.isArray(viteConf.ssr.noExternal)
              ? viteConf.ssr.noExternal
              : []),
            'lodash-es',
          ];
        }
      },
      // viteVuePluginOptions: {},

      vitePlugins: [...tailwindcss()],
    },

    // Full list of options: https://v2.quasar.dev/quasar-cli-vite/quasar-config-js#devServer
    devServer: {
      https: false,
      open: false, // opens browser window automatically
      port: port,
      strictPort: true, // never move to another port: CORS only allows CLIENT_URL
      host: '0.0.0.0',
    },

    // https://v2.quasar.dev/quasar-cli-vite/quasar-config-js#framework
    framework: {
      config: {
        dark: true,
        // No ripple: the interface is flat, hover and focus already say enough
        ripple: false,
      },

      // Quasar's own icons (select arrows, checkboxes...) are inline SVG paths: no icon font
      iconSet: 'svg-mdi-v7',
      // lang: 'en-US', // Quasar language pack

      // For special cases outside of where the auto-import strategy can have an impact
      // (like functional components as one of the examples),
      // you can manually specify Quasar components/directives to be available everywhere:
      //
      // components: [],
      // directives: [],

      // Quasar plugins
      plugins: ['Notify', 'Cookies', 'Meta', 'Dialog'],
    },

    // animations: 'all', // --- includes all animations
    // https://v2.quasar.dev/options/animations
    animations: [],

    // https://v2.quasar.dev/quasar-cli-vite/quasar-config-js#sourcefiles
    // sourceFiles: {
    //   rootComponent: 'src/App.vue',
    //   router: 'src/router/index',
    //   store: 'src/store/index',
    //   registerServiceWorker: 'src-pwa/register-service-worker',
    //   serviceWorker: 'src-pwa/custom-service-worker',
    //   pwaManifestFile: 'src-pwa/manifest.json',
    // },

    // https://v2.quasar.dev/quasar-cli-vite/developing-ssr/configuring-ssr
    ssr: {
      // ssrPwaHtmlFilename: 'offline.html', // do NOT use index.html as name!
      // will mess up SSR

      // extendSSRWebserverConf (esbuildConf) {},
      // extendPackageJson (json) {},

      pwa: false,

      // manualStoreHydration: true,
      // manualPostHydrationTrigger: true,

      prodPort: process.env.CLIENT_PORT, // The default port that the production server should use
      // (gets superseded if process.env.PORT is specified at runtime)

      middlewares: [
        'render', // keep this as last one
      ],
    },

    // https://v2.quasar.dev/quasar-cli-vite/developing-pwa/configuring-pwa
    pwa: {
      workboxMode: 'generateSW', // or 'injectManifest'
      injectPwaMetaTags: true,
      swFilename: 'sw.js',
      manifestFilename: 'manifest.json',
      useCredentialsForManifestTag: false,
      // useFilenameHashes: true,
      // extendGenerateSWOptions (cfg) {}
      // extendInjectManifestOptions (cfg) {},
      // extendManifestJson (json) {}
      // extendPWACustomSWConf (esbuildConf) {}
    },
  };
});
