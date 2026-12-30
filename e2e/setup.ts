// Before every run: the databases are made again from the migrations, as the owner, and the web app's standalone server
// has its files beside it, as in its image.
import { resolveBinary } from 'dbmate';
import { execFile } from 'node:child_process';
import { cp } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import pg from 'pg';

import { databaseUrl, STACKS } from './env.ts';

const admin = new pg.Client({
  connectionString: databaseUrl('TEST_SUPERUSER_DATABASE_URL', 'playtypus_test'),
});
await admin.connect();
for (const { database } of Object.values(STACKS)) {
  await admin.query(`DROP DATABASE IF EXISTS ${database} WITH (FORCE)`);
  await admin.query(`CREATE DATABASE ${database} OWNER playtypus_owner`);
  await admin.query(`GRANT CONNECT ON DATABASE ${database} TO playtypus_app`);
  await promisify(execFile)(resolveBinary(), [
    '--url',
    databaseUrl('TEST_DATABASE_URL', database),
    '--migrations-dir',
    fileURLToPath(new URL('../db/migrations', import.meta.url)),
    '--no-dump-schema',
    'up',
  ]);
}
await admin.end();

const web = new URL('../apps/web/', import.meta.url);
const standalone = new URL('.next/standalone/apps/web/', web);
for (const folder of ['.next/static', 'public']) {
  await cp(new URL(folder, web), new URL(folder, standalone), { recursive: true });
}
