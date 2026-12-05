import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    passWithNoTests: true,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/index.ts', 'src/testing/**', 'src/**/*.test.ts'],
      thresholds: { 'src/domain/**': { lines: 90 } },
    },
  },
});
