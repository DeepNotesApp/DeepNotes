import path from 'path';
import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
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

    // The dev database's data folder belongs to another user: scanning it fails
    exclude: [...configDefaults.exclude, '**/postgres_data/**'],

    // The integration tests share one database and wipe tables they use, so
    // their files must not run at the same time
    singleThread: process.env.INTEGRATION_TESTS === 'true',
  },
});
