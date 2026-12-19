// Two modes, because type information is what makes linting slow (it builds a
// TypeScript program for the whole project: minutes and gigabytes of memory):
//   pnpm run lint        fast: formatting, import order, unused code, Vue rules
//   pnpm run lint:types  adds the rules that need types (floating promises...)
const typeAware = process.env.ESLINT_TYPES === '1';

// Zod is taken from where it is set up for the site's Content-Security-Policy
const zodPath = {
  name: 'zod',
  allowTypeImports: true,
  message: 'Import `z` from src/shared/utils/zod.',
};

const serverPattern = {
  group: ['@deepnotes/app-server', '@deepnotes/app-server/*'],
  allowTypeImports: true,
  message: 'Use `import type`: server code must not reach the client.',
};

module.exports = {
  // https://eslint.org/docs/user-guide/configuring#configuration-cascading-and-hierarchy
  // This option interrupts the configuration hierarchy at this file
  // Remove this if you have an higher level ESLint config file (it usually happens into a monorepos)
  root: true,

  // https://eslint.vuejs.org/user-guide/#how-to-use-a-custom-parser
  // Must use parserOptions instead of "parser" to allow vue-eslint-parser to keep working
  // `parser: 'vue-eslint-parser'` is already included with any 'plugin:vue/**' config and should be omitted
  parserOptions: {
    parser: require.resolve('@typescript-eslint/parser'),
    extraFileExtensions: ['.vue'],
    tsconfigRootDir: __dirname,
    project: typeAware ? './tsconfig.json' : null,
  },

  env: {
    browser: true,
    es2021: true,
    node: true,
    'vue/setup-compiler-macros': true,
  },

  // Rules order is important, please avoid shuffling them
  extends: [
    // Base ESLint recommended rules
    // 'eslint:recommended',

    // https://github.com/typescript-eslint/typescript-eslint/tree/master/packages/eslint-plugin#usage
    // ESLint typescript rules
    'plugin:@typescript-eslint/recommended',

    'base',

    // Uncomment any of the lines below to choose desired strictness,
    // but leave only one uncommented!
    // See https://eslint.vuejs.org/rules/#available-rules
    'plugin:vue/vue3-essential', // Priority A: Essential (Error Prevention)
    // 'plugin:vue/vue3-strongly-recommended', // Priority B: Strongly Recommended (Improving Readability)
    // 'plugin:vue/vue3-recommended', // Priority C: Recommended (Minimizing Arbitrary Choices and Cognitive Overhead)

    // https://github.com/prettier/eslint-config-prettier#installation
    // usage with Prettier, provided by 'eslint-config-prettier'.
    'prettier',
  ],

  plugins: [
    // required to apply rules which need type information
    '@typescript-eslint',

    // https://eslint.vuejs.org/user-guide/#why-doesn-t-it-work-on-vue-files
    // required to lint *.vue files
    'vue',

    // Tailwind class rules (see docs/ground-truth/client-styling.md)
    'better-tailwindcss',

    // https://github.com/typescript-eslint/typescript-eslint/issues/389#issuecomment-509292674
    // Prettier has not been included as plugin to avoid performance impact
    // add it as an extension for your IDE
  ],

  settings: {
    'better-tailwindcss': {
      entryPoint: 'src/css/tailwind.css',
      callees: ['cn', 'cva', 'clsx', 'twMerge'],
    },
  },

  globals: {
    ga: 'readonly', // Google Analytics
    __statics: 'readonly',
    __QUASAR_SSR__: 'readonly',
    __QUASAR_SSR_SERVER__: 'readonly',
    __QUASAR_SSR_CLIENT__: 'readonly',
    __QUASAR_SSR_PWA__: 'readonly',
    process: 'readonly',
    chrome: 'readonly',
  },

  // A disable comment that no longer silences anything is a leftover: fail
  reportUnusedDisableDirectives: true,

  ignorePatterns: [
    // Declarations (some generated), not code
    '*.d.ts',
    'dist',
    'node_modules',
    '.eslintrc.js',
    'src-ssr',
    'src-worker',
    // Outside the TypeScript project that the lint rules need
    'test',
    'public/argon2-bundled.min.js',
  ],

  overrides: [
    {
      // Logic never reaches for the app's global state (appRuntime,
      // userSession, appStorages). It takes what it needs: the page code from
      // its Pages (app.env), data code `services` (src/core/services.ts), the
      // rest as arguments. Every `.ts` file is held to that; who may import the
      // state is listed below, and components may too.
      files: ['src/**/*.ts'],
      excludedFiles: [
        // They create the state, or bind it to what takes it as an argument
        'src/boot/**',
        'src/core/app-runtime.ts',
        'src/core/services.ts',
        'src/core/realtime/context.ts',
        // They own the session: they write it, read it back and end it
        'src/features/auth/{derive-user-values,login,logout,refresh,tokens}.ts',
        'src/stores/ui.ts',
        // Provides itself to appRuntime
        'src/features/text-editor/tiptap/index.ts',
        // A table of buttons: reads the editor when one is clicked
        'src/features/toolbar/toolbar-groups.ts',
      ],
      rules: {
        '@typescript-eslint/no-restricted-imports': [
          'error',
          {
            paths: [zodPath],
            patterns: [
              serverPattern,
              {
                group: [
                  'src/core/app-runtime-state',
                  'src/core/user-session',
                  'src/core/app-storages',
                ],
                allowTypeImports: true,
                message:
                  'Take it as an argument: `app.env` (page code), `services: ClientServices` (src/core/services.ts).',
              },
            ],
          },
        ],
      },
    },
    {
      // The page editor's model reaches nothing outside itself: the stores,
      // the router helpers, the tRPC client and the computed graph come in
      // through `app.env` (src/features/canvas/page-env.ts). The websocket is
      // the adapter that env creates, so it is the one file that may.
      files: [
        'src/features/canvas/*.ts',
        'src/features/canvas/{notes,arrows,regions,selection,camera,space,elems,collab}/**/*.ts',
      ],
      excludedFiles: ['src/features/canvas/collab/websocket.ts'],
      rules: {
        '@typescript-eslint/no-restricted-imports': [
          'error',
          {
            paths: [zodPath],
            patterns: [
              serverPattern,
              {
                group: [
                  'src/core/app-runtime-state',
                  'src/core/user-session',
                  'src/core/app-storages',
                  'src/core/stores',
                  'src/shared/utils/helpers',
                  'src/core/trpc',
                  'src/core/computed/*',
                  'src/stores/*',
                ],
                allowTypeImports: true,
                message:
                  'Ask `env` (src/features/canvas/page-env.ts): pass it to the class, and bind it in src/core/app-runtime.ts.',
              },
            ],
          },
        ],
      },
    },
    {
      // Where zod is set up
      files: ['src/shared/utils/zod.ts'],
      rules: {
        '@typescript-eslint/no-restricted-imports': 'off',
      },
    },
  ],

  // add your custom rules here
  rules: {
    // A `!` says "this cannot be missing" where the types say it can, and a
    // wrong one fails far from its cause. Check for it (an early return), take
    // `required(value, what)` (fails there, saying what) or `injectStrict` (for
    // `inject`), so the places that are only trusted stay few and are marked.
    '@typescript-eslint/no-non-null-assertion': 'error',

    // The client may use the server's types, never its code: a value import
    // would put stripe, knex and the database layer in the browser bundle
    '@typescript-eslint/no-restricted-imports': [
      'error',
      {
        paths: [zodPath],
        patterns: [serverPattern],
      },
    ],

    'prefer-promise-reject-errors': 'off',

    quotes: ['warn', 'single', { avoidEscape: true }],

    // this rule, if on, would require explicit return type on the `render` function
    '@typescript-eslint/explicit-function-return-type': 'off',

    // in plain CommonJS modules, you can't use `import foo = require('foo')` to pass this rule, so it has to be disabled
    '@typescript-eslint/no-var-requires': 'off',

    // The core 'no-unused-vars' rules (in the eslint:recommended ruleset)
    // does not work with type definitions
    'no-unused-vars': 'off',

    // allow debugger during development only
    'no-debugger': 'off',

    'vue/multi-word-component-names': 'off',

    // Quasar's CSS is global and unlayered, so these names do not mean what
    // Tailwind's do (docs/ground-truth/client-styling.md, "Collisions")
    'better-tailwindcss/no-restricted-classes': [
      'error',
      {
        restrict: [
          {
            pattern: '^(hidden|invisible)$',
            message:
              'Quasar redefines this class (`hidden` is !important, `invisible` hides descendants): use `max-md:hidden`, `md:hidden`, `opacity-0` or v-show.',
          },
          {
            pattern:
              '^(row|column|no-wrap|full-width|full-height|col(-[a-z0-9]+)*|q-[pm][atrblxy]?-[a-z]+|text-h[1-6]|d-[a-z-]+)$',
            message:
              'Quasar-only layout class: use Tailwind (`flex`, `flex-col`, `w-*`, `p-*`, `text-xl/8`, `max-lg:hidden`...).',
          },
        ],
      },
    ],
    // Class order, fixed by `pnpm run fix` (Prettier's Tailwind plugin crashes
    // on .vue files with the Prettier version used here)
    'better-tailwindcss/enforce-consistent-class-order': 'error',
    'better-tailwindcss/no-conflicting-classes': 'error',
    'better-tailwindcss/no-duplicate-classes': 'error',

    ...(typeAware
      ? {}
      : {
          '@typescript-eslint/no-floating-promises': 'off',
          '@typescript-eslint/await-thenable': 'off',
        }),
  },
};
