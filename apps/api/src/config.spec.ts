import { describe, expect, it } from 'vitest';

import { loadConfig } from './config.js';

const env = { APP_ORIGIN: 'https://playtypus.example.test', APP_DATABASE_URL: 'postgres://secret' };

describe('The settings', () => {
  it('have defaults for what can', () => {
    expect(loadConfig(env)).toEqual({
      host: '127.0.0.1',
      port: 4000,
      logLevel: 'info',
      appOrigin: 'https://playtypus.example.test',
      databaseUrl: 'postgres://secret',
    });
  });

  it.each([
    { APP_ORIGIN: undefined },
    { APP_ORIGIN: 'http://playtypus.example.test' },
    { APP_ORIGIN: 'https://playtypus.example.test/' },
    { APP_DATABASE_URL: undefined },
    { PORT: 'x' },
    { LOG_LEVEL: 'loud' },
  ])('are refused, and never quoted: %o', (wrong) => {
    expect(() => loadConfig({ ...env, ...wrong })).toThrow(/^(?!.*secret)/);
  });

  it('allow plain http on this machine', () => {
    expect(loadConfig({ ...env, APP_ORIGIN: 'http://localhost:3000' }).appOrigin).toBe(
      'http://localhost:3000',
    );
  });
});
