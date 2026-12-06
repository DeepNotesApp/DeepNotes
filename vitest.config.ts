import path from 'path';
import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    // One Vue: the shared packages' sources may sit beside another copy of it,
    // and a computed from one copy does not track the data of the other
    dedupe: ['vue'],
    alias: [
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
    exclude: [...configDefaults.exclude, '**/postgres_data/**'],

    // Each integration test file works in a clone of the migrated database
    // and may wipe the tables it uses, so files can run at the same time
    // (Redis is still shared: those tests use keys and channels of their own)
    setupFiles:
      process.env.INTEGRATION_TESTS === 'true'
        ? ['packages/@deeplib/data/test/support/own-database.ts']
        : [],
  },
});
