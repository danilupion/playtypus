import base from '@slango.configs/vitest/default';
import { defineConfig, mergeConfig } from 'vitest/config';

// The API against playtypus_test, which @playtypus/db's database tests rebuild first (turbo runs them before these).
// One server has the rooms at a time, so files run one after another.
export default mergeConfig(
  base,
  defineConfig({
    test: { include: ['tests/**/*.spec.ts'], fileParallelism: false, testTimeout: 15_000 },
  }),
);
