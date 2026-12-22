module.exports = {
  root: true,

  extends: ['base'],

  parserOptions: {
    tsconfigRootDir: __dirname,
    // account/ is checked with the client's settings (see its tsconfig.json)
    project: ['./tsconfig.json', './account/tsconfig.json'],
  },

  ignorePatterns: [
    'dist',
    'node_modules',
    '.eslintrc.js',
    'tsup.config.ts',
    // Outside the TypeScript project that the lint rules need
    'test',
  ],
};
