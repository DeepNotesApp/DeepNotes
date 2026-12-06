module.exports = {
  root: true,

  env: {
    es2021: true,
    node: true,
  },

  extends: ['plugin:@typescript-eslint/recommended', 'prettier'],

  parserOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module',
    tsconfigRootDir: __dirname,
    project: './tsconfig.json',
  },

  plugins: [
    '@typescript-eslint',
    'unused-imports',
    'simple-import-sort',
    'prettier',
  ],

  // A suppression comment that suppresses nothing is dead weight that hides
  // what it once explained
  reportUnusedDisableDirectives: true,

  rules: {
    '@typescript-eslint/no-unused-vars': 'off',
    'unused-imports/no-unused-imports': 'error',
    'unused-imports/no-unused-vars': [
      'warn',
      {
        vars: 'all',
        varsIgnorePattern: '^_',
        args: 'after-used',
        argsIgnorePattern: '^_',
      },
    ],

    '@typescript-eslint/no-explicit-any': 'off',
    '@typescript-eslint/no-non-null-assertion': 'error',
    // `@ts-ignore` stays silent once the error is gone; `@ts-expect-error`
    // fails then, so a stale suppression cannot outlive its reason
    '@typescript-eslint/ban-ts-comment': [
      'error',
      { 'ts-ignore': true, 'ts-expect-error': 'allow-with-description' },
    ],
    '@typescript-eslint/ban-types': 'off',

    'simple-import-sort/imports': 'error',
    'simple-import-sort/exports': 'error',

    '@typescript-eslint/no-floating-promises': 'error',
    '@typescript-eslint/await-thenable': 'error',

    '@typescript-eslint/consistent-type-imports': [
      'error',
      { disallowTypeAnnotations: false },
    ],

    'prettier/prettier': ['error', { endOfLine: 'auto' }],

    '@typescript-eslint/no-non-null-asserted-optional-chain': 'off',
  },
};
