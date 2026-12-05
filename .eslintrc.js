module.exports = {
  root: true,

  extends: ['base'],

  parserOptions: {
    tsconfigRootDir: __dirname,
    project: './tsconfig.json',
  },

  ignorePatterns: [
    'dist',
    'node_modules',
    '.eslintrc.js',
    'list-duplicates.js',
    'vitest.config.ts',
    'vite.config.ts',
  ],
};
