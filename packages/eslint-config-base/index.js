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

    // `...args: any[]` is how TypeScript says "any function": that one stays
    '@typescript-eslint/no-explicit-any': ['error', { ignoreRestArgs: true }],
    // `x!: T` claims a value that is not there yet, as `!` does
    'no-restricted-syntax': [
      'error',
      {
        selector:
          'PropertyDefinition[definite=true], VariableDeclarator[definite=true]',
        message: 'Hold it in an optional field, or pass it forward.',
      },
      // Server logs are stored and searchable: values hold addresses, keys
      // and notes. Errors may be dumped; log a count or an id otherwise
      {
        selector:
          'CallExpression[callee.property.name=/^(info|debug|verbose)$/][arguments.0.value=/%[oOj]/]',
        message: 'Do not log whole values: name the thing, or log its id.',
      },
      // Inside a transaction, a write on another connection is neither rolled
      // back with it nor sees what it did
      {
        selector:
          "CallExpression[callee.property.name='transaction'] CallExpression[callee.object.property.name='dataAbstraction'][callee.property.name=/^(insert|patch|delete|hset|hmset)$/]:not(:has(Property[key.name='dtrx']))",
        message: 'Pass `{ dtrx }`: this write is part of the transaction.',
      },
      {
        selector:
          "CallExpression[callee.property.name='transaction'] CallExpression[callee.property.name='query'][arguments.length=0]",
        message: 'Pass the transaction: `query(dtrx.trx)`.',
      },
    ],
    '@typescript-eslint/no-non-null-assertion': 'error',
    // `@ts-ignore` stays silent once the error is gone; `@ts-expect-error`
    // fails then, so a stale suppression cannot outlive its reason
    '@typescript-eslint/ban-ts-comment': [
      'error',
      { 'ts-ignore': true, 'ts-expect-error': 'allow-with-description' },
    ],
    // Vue's `defineProps` takes an interface that only names another type
    '@typescript-eslint/no-empty-object-type': [
      'error',
      { allowInterfaces: 'with-single-extends' },
    ],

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

  // A spec may build half an object, or reach into one
  overrides: [
    {
      files: ['**/*.spec.ts', '**/test/**'],
      rules: { '@typescript-eslint/no-explicit-any': 'off' },
    },
  ],
};
