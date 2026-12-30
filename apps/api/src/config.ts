/** The API's settings, from the environment. Errors never echo a connection string. */
export interface ApiConfig {
  host: string;
  port: number;
  logLevel: string;
  /** The app's origin: the only one that writes and sockets may come from. */
  appOrigin: string;
  /** playtypus_app's connection. Never the owner's (ADR-0005 §6). */
  databaseUrl: string;
}

const LOG_LEVELS = ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'];

/** Plain http is for this machine only: development and tests. */
const isLoopback = (hostname: string): boolean =>
  hostname === 'localhost' || hostname.endsWith('.localhost') || hostname === '127.0.0.1';

const required = (env: NodeJS.ProcessEnv, name: string): string => {
  const value = env[name];
  if (!value) {
    throw new Error(`${name} is not set`);
  }
  return value;
};

/** An origin and nothing else: https (or http on a loopback host), with no path, query or credentials. */
const readOrigin = (value: string): string => {
  const url = URL.parse(value);
  if (
    url === null ||
    url.origin !== value ||
    !(url.protocol === 'https:' || (url.protocol === 'http:' && isLoopback(url.hostname)))
  ) {
    throw new Error(
      'APP_ORIGIN must be an https origin (http only on a loopback host), with no path',
    );
  }
  return url.origin;
};

export const loadConfig = (env: NodeJS.ProcessEnv): ApiConfig => {
  const port = Number(env.PORT ?? 4000);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error('PORT must be a port number');
  }
  const logLevel = env.LOG_LEVEL ?? 'info';
  if (!LOG_LEVELS.includes(logLevel)) {
    throw new Error(`LOG_LEVEL must be one of ${LOG_LEVELS.join(', ')}`);
  }
  return {
    host: env.HOST ?? '127.0.0.1',
    port,
    logLevel,
    appOrigin: readOrigin(required(env, 'APP_ORIGIN')),
    databaseUrl: required(env, 'APP_DATABASE_URL'),
  };
};
