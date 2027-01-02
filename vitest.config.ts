import { availableParallelism } from 'node:os';
import { defineConfig } from 'vitest/config';

// Some tests live through several years of city life: the limit only stops a hang, it does not measure speed.
export default defineConfig({
  test: {
    // The client reads its options as soon as it is loaded.
    setupFiles: ['packages/client/test/storage.ts'],
    include: ['packages/*/test/**/*.test.ts'],
    // Tests that live through years fill a whole core: two on the same one only make each other late.
    maxWorkers: Math.max(3, Math.floor(availableParallelism() / 2)),
    testTimeout: 180000,
    hookTimeout: 180000,
  },
});
