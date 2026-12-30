// Shared by the setup, the servers' settings and the tests. Node runs it as it is, so it imports nothing of the project.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const envFile = fileURLToPath(new URL('../.env', import.meta.url));
if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

/**
 * Two of everything but the web app: one for most tests, and one whose API the restart tests stop and start. Each API
 * has a database to itself, since only one at a time may have the rooms.
 */
export const STACKS = {
  main: { gateway: 3495, api: 4495, database: 'playtypus_e2e' },
  restarts: { gateway: 3595, api: 4595, database: 'playtypus_e2e_restarts' },
} as const;
export type Stack = (typeof STACKS)[keyof typeof STACKS];

export const WEB_PORT = 3496;
export const PLAUSIBLE_PORT = 4498;

/** The one origin the browser sees. */
export const originOf = ({ gateway }: Stack): string => `http://localhost:${gateway}`;

/** A role's connection: the test database's, with another database's name. */
export const databaseUrl = (
  name: 'TEST_APP_DATABASE_URL' | 'TEST_DATABASE_URL' | 'TEST_SUPERUSER_DATABASE_URL',
  database: string,
): string => {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not set. Copy .env.example to .env and run \`pnpm db:up\`.`);
  }
  const parsed = new URL(value);
  parsed.pathname = `/${database}`;
  return parsed.toString();
};

export const apiEnv = (stack: Stack): Record<string, string> => ({
  PORT: String(stack.api),
  LOG_LEVEL: 'warn',
  APP_ORIGIN: originOf(stack),
  APP_DATABASE_URL: databaseUrl('TEST_APP_DATABASE_URL', stack.database),
});
