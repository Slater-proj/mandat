import { defineConfig } from 'vitest/config';

// Some tests live through several years of city life: the limit only stops a hang, it does not measure speed.
export default defineConfig({
  test: {
    // The client reads its options as soon as it is loaded.
    setupFiles: ['packages/client/test/storage.ts'],
    include: ['packages/*/test/**/*.test.ts'],
    testTimeout: 180000,
    hookTimeout: 180000,
  },
});
