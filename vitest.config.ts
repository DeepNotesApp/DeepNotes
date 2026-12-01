import path from 'path';
import { defineConfig } from 'vitest/config';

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
  },
});
