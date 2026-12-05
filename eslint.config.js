import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import tseslint from 'typescript-eslint';

const forgePackages = ['@forge/*'];
const layer = (files, group, message) => ({
  files,
  rules: { 'no-restricted-imports': ['error', { patterns: [{ group, message }] }] },
});

export default tseslint.config(
  { ignores: ['**/dist/**', 'coverage/**', 'node_modules/**', '.forge/**'] },
  js.configs.recommended,
  {
    files: ['**/*.ts', '**/*.tsx'],
    extends: [tseslint.configs.strictTypeChecked],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      eqeqeq: 'error',
      'no-console': 'error',
      'no-magic-numbers': ['error', { ignore: [-1, 0, 1, 2], ignoreArrayIndexes: true }],
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-non-null-assertion': 'error',
      '@typescript-eslint/explicit-module-boundary-types': 'error',
    },
  },
  {
    files: ['**/*.test.ts', 'src/testing/**', 'src/config/constants.ts', 'vitest.config.ts'],
    rules: { 'no-magic-numbers': 'off', '@typescript-eslint/no-non-null-assertion': 'off' },
  },
  {
    files: ['src/**/*.ts'],
    ignores: ['src/adapters/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: forgePackages, message: 'Only adapters and handler entry points touch Forge' },
          ],
        },
      ],
    },
  },
  // Layer rules from docs/ARCHITECTURE.md
  layer(
    ['src/domain/**'],
    [...forgePackages, '**/services/**', '**/adapters/**', '**/handlers/**'],
    'domain imports only config and contracts',
  ),
  layer(
    ['src/services/**'],
    [...forgePackages, '**/adapters/**', '**/handlers/**'],
    'services depend on ports, not adapters or Forge',
  ),
  layer(['src/adapters/**'], ['**/handlers/**'], 'adapters must not import handlers'),
  layer(['src/handlers/**'], [...forgePackages, '**/domain/**'], 'handlers go through services'),
  layer(
    ['frontend/**'],
    [
      '**/src/config/**',
      '**/src/domain/**',
      '**/src/services/**',
      '**/src/adapters/**',
      '**/src/handlers/**',
    ],
    'frontend imports only src/contracts',
  ),
  prettier,
);
