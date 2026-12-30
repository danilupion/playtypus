import { createDatabase } from '@playtypus/db/client';
import { sql } from 'kysely';
import { pino } from 'pino';

import { buildApp } from './app.js';
import { loadConfig } from './config.js';
import { createDevices } from './devices/store.js';
import { Hub } from './rooms/hub.js';
import { createRooms } from './rooms/store.js';
import { codeOf, takeOver } from './writer.js';

const config = loadConfig(process.env);
const db = createDatabase({
  connectionString: config.databaseUrl,
  applicationName: 'playtypus-api',
});

// The owner could do anything to the tables, so the server won't start as it.
const { rows } = await sql<{ login: string }>`SELECT session_user AS login`.execute(db);
if (rows[0]?.login !== 'playtypus_app') {
  throw new Error('APP_DATABASE_URL must log in as playtypus_app');
}

const log = pino({
  level: config.logLevel,
  // Neither who asked, nor from where.
  serializers: { req: ({ method, url }: { method: string; url: string }) => ({ method, url }) },
});
const writer = await takeOver(config.databaseUrl, log);
const devices = createDevices(db);
const rooms = createRooms(db, writer.epoch);
const hub = new Hub({
  rooms,
  devices,
  epoch: writer.epoch,
  log,
  onReplaced: () => {
    log.fatal('Another server has the rooms now');
    process.exit(1);
  },
});
const server = await buildApp({ loggerInstance: log, appOrigin: config.appOrigin, devices, hub });

const sweeping = setInterval(() => {
  hub.sweep();
}, 60_000);
const tidy = async (): Promise<void> => {
  try {
    const now = new Date();
    await rooms.forget(now, hub.ids());
    await devices.forget(now);
  } catch (error) {
    log.error(codeOf(error), 'Old rooms and devices could not be deleted');
  }
};
const tidying = setInterval(() => void tidy(), 60 * 60_000);

/** Everything is saved and everyone told, in this order, and then the next server may start (ADR-0005 §3). */
let stopping = false;
const stop = async (): Promise<void> => {
  if (stopping) {
    return;
  }
  stopping = true;
  clearInterval(sweeping);
  clearInterval(tidying);
  await hub.stop();
  await writer.close();
  await server.close();
  await db.destroy();
};
process.on('SIGTERM', () => void stop());
process.on('SIGINT', () => void stop());

await server.listen({ host: config.host, port: config.port });
await tidy();
