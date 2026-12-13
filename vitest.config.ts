import path from 'path';
import { configDefaults, defineConfig } from 'vitest/config';

// Said out loud: a run that skips them looks green all the same
if (process.env.INTEGRATION_TESTS !== 'true') {
  console.warn(
    'The tests that need Postgres are skipped: run scripts/test-integration.sh',
  );
}

export default defineConfig({
  resolve: {
    alias: [
      {
        // One Vue: the shared packages' sources may sit beside another copy of
        // it, and a computed from one copy does not track the data of the other
        find: /^vue$/,
        replacement: path.resolve(__dirname, 'apps/client/node_modules/vue'),
      },
      {
        // Test the sources of the shared packages, not their compiled output
        find: /^@(deeplib|stdlib)\/([^/]+)(?:\/src)?(\/.*)?$/,
        replacement: path.resolve(__dirname, 'packages/@$1/$2/src$3'),
      },
    ],
  },
  plugins: [
    {
      // Each app imports its own files as 'src/...'
      name: 'app-src-alias',
      resolveId(source, importer) {
        const app = importer?.match(/^(.*\/apps\/[^/]+)\//)?.[1];

        if (source.startsWith('src/') && app != null) {
          return this.resolve(path.join(app, source), importer, {
            skipSelf: true,
          });
        }
      },
    },
  ],
  test: {
    globals: true,

    // Docker owns postgres_data (see docker-compose.yml): it cannot be scanned
    exclude: [...configDefaults.exclude, '**/dist/**', '**/postgres_data/**'],

    // Each integration test file works in a clone of the migrated database
    // and may wipe the tables it uses, so files can run at the same time
    setupFiles:
      process.env.INTEGRATION_TESTS === 'true'
        ? ['packages/@deeplib/data/test/support/own-database.ts']
        : [],

    // With that many files at once, the database can be slow to answer
    ...(process.env.INTEGRATION_TESTS === 'true' && {
      hookTimeout: 30_000,
      testTimeout: 30_000,
    }),
  },
});
