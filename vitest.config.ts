import { defineConfig } from 'vitest/config';

// Some tests live through several years of city life: the limit only stops a hang, it does not measure speed.
export default defineConfig({
  test: { include: ['packages/*/test/**/*.test.ts'], testTimeout: 180000, hookTimeout: 180000 },
});
