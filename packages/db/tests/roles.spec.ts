import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { appUrl } from './env.js';

const client = new pg.Client({ connectionString: appUrl() });
beforeAll(async () => client.connect());
afterAll(async () => client.end());

/** The SQLSTATE it fails with, or null. Nothing stays. */
const errorCode = async (sql: string): Promise<string | null> => {
  await client.query('BEGIN');
  try {
    await client.query(sql);
    return null;
  } catch (error) {
    return (error as { code?: string }).code ?? 'unknown';
  } finally {
    await client.query('ROLLBACK');
  }
};

const DENIED = '42501';
const DEVICE = `INSERT INTO app.devices (secret_hash) VALUES (sha256('a')) RETURNING id`;

describe('The API’s role', () => {
  it('owns nothing', async () => {
    const { rows } = await client.query(
      `SELECT relname FROM pg_class WHERE relowner = current_user::regrole
       UNION ALL SELECT nspname FROM pg_namespace WHERE nspowner = current_user::regrole`,
    );
    expect(rows).toEqual([]);
  });

  it.each([
    'CREATE TABLE app.mine (id int)',
    'CREATE TABLE public.mine (id int)',
    'DROP TABLE app.rooms',
    'ALTER TABLE app.rooms ADD COLUMN extra int',
    'TRUNCATE app.rooms',
    `UPDATE app.devices SET secret_hash = sha256('b')`,
    'UPDATE app.guests SET device_id = uuidv7()',
    'UPDATE app.writers SET started_at = now()',
    'SELECT * FROM public.schema_migrations',
  ])('can not: %s', async (sql) => {
    expect(await errorCode(sql)).toBe(DENIED);
  });

  it('can do its work', async () => {
    expect(await errorCode(DEVICE)).toBeNull();
    expect(await errorCode('DELETE FROM app.rooms')).toBeNull();
  });
});

describe('The tables', () => {
  const guest = (name: string, avatar: number): string =>
    `WITH d AS (${DEVICE}) INSERT INTO app.guests (device_id, name, avatar) SELECT id, '${name}', ${avatar} FROM d`;
  const room = (code: string): string =>
    `WITH w AS (INSERT INTO app.writers (started_at, seen_at) VALUES (now(), now()) RETURNING epoch)
     INSERT INTO app.rooms (id, code, state, epoch, saved_at, used_at)
     SELECT uuidv7(), '${code}', '{}', epoch, now(), now() FROM w`;

  it('refuse what the app would never write', async () => {
    expect(await errorCode(guest('Ana', 16))).toBeNull();
    expect(await errorCode(guest('', 1))).toBe('23514');
    expect(await errorCode(guest('Ana', 17))).toBe('23514');
    expect(await errorCode(room('BCD234'))).toBeNull();
    expect(await errorCode(room('BCD23O'))).toBe('23514');
    expect(await errorCode(room('BCD23'))).toBe('23514');
  });
});
