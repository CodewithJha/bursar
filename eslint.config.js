import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import tseslint from 'typescript-eslint';

const forge = '@forge/*';
const [api, kvs, resolver] = ['api', 'kvs', 'resolver'].map((name) => `@forge/${name}`);
const inner = (layers) => layers.map((name) => `**/${name}/**`);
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
    files: [
      '**/*.test.{ts,tsx}',
      'src/testing/**',
      'src/config/constants.ts',
      '**/vitest.config.ts',
      'frontend/src/lib/constants.ts',
      'frontend/src/three/layout.ts',
    ],
    rules: { 'no-magic-numbers': 'off', '@typescript-eslint/no-non-null-assertion': 'off' },
  },
  {
    files: ['scripts/**/*.mjs'],
    languageOptions: {
      globals: {
        URL: 'readonly',
        process: 'readonly',
        console: 'readonly',
        HTMLCanvasElement: 'readonly',
        performance: 'readonly',
      },
    },
    rules: { 'no-console': 'off' },
  },
  // Layer and Forge import rules from docs/ARCHITECTURE.md; later blocks replace earlier ones per file.
  layer(['src/**/*.ts'], [api, kvs, resolver], 'Forge packages are reached through adapters'),
  layer(
    ['src/domain/**'],
    [forge, ...inner(['services', 'adapters', 'handlers'])],
    'domain imports only config and contracts',
  ),
  layer(
    ['src/services/**'],
    [forge, ...inner(['adapters', 'handlers'])],
    'services depend on ports, not adapters or Forge',
  ),
  layer(
    ['src/handlers/**'],
    [api, kvs, ...inner(['domain'])],
    'handlers go through services; only @forge/resolver is allowed',
  ),
  layer(
    ['src/adapters/**'],
    [kvs, resolver, ...inner(['handlers'])],
    'only adapters/storage imports @forge/kvs',
  ),
  layer(
    ['src/adapters/storage/**'],
    [resolver, ...inner(['handlers'])],
    'adapters must not import handlers',
  ),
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
