import preset from '@slango.configs/oxlint/typescript-isomorphic.js';
import { defineConfig } from 'oxlint';

const outside =
  'Games and rooms are pure: time, chance and the outside world come in as arguments (ADR-0002).';

export default defineConfig({
  extends: [preset],
  rules: {
    'no-restricted-globals': [
      'error',
      ...['Date', 'setTimeout', 'setInterval', 'performance', 'crypto', 'fetch', 'process'].map(
        (name) => ({
          name,
          message: outside,
        }),
      ),
    ],
    'no-restricted-properties': ['error', { object: 'Math', property: 'random', message: outside }],
    'no-restricted-imports': ['error', { patterns: [{ group: ['node:*'], message: outside }] }],
  },
  overrides: [
    {
      // To read the matches saved by each version.
      files: ['**/*.spec.ts'],
      rules: { 'no-restricted-imports': 'off' },
    },
    {
      // Run by hand, from outside.
      files: ['scripts/**'],
      rules: { 'no-restricted-globals': 'off', 'no-restricted-properties': 'off' },
    },
  ],
});
