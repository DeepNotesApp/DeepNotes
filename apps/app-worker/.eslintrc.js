module.exports = {
  root: true,

  extends: ['base'],

  parserOptions: {
    tsconfigRootDir: __dirname,
    project: './tsconfig.json',
  },

  // Tests are outside the TypeScript project that the lint rules need
  ignorePatterns: ['dist', 'node_modules', 'generated', '.eslintrc.js', 'test'],
};
