module.exports = {
  root: true,

  extends: ['base'],

  parserOptions: {
    tsconfigRootDir: __dirname,
    project: './tsconfig.json',
  },

  ignorePatterns: ['dist', 'node_modules', 'generated', '.eslintrc.js', 'test'],
};
