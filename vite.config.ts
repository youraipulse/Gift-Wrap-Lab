import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 1400 },
  test: { include: ['tests/unit/**/*.test.ts'] },
});
