import type { Database } from '@playtypus/db/client';
import type { Guest, GuestInput } from '@playtypus/protocol/http';

import { sql } from 'kysely';
import { createHash, randomBytes } from 'node:crypto';

import { keep, limits } from '../limits.js';
import { Refusal } from '../refusal.js';

const hashOf = (secret: string): Buffer => createHash('sha256').update(secret).digest();

const guestColumns = ['id', 'name', 'avatar'] as const;

/** Browsers and who plays on them. A device is only ever named by its id: its secret stays in its cookie. */
export interface Devices {
  create: () => Promise<{ id: string; secret: string }>;
  /** The device with this secret, seen now. */
  find: (secret: string) => Promise<string | null>;
  /** The last one used, first. */
  guests: (device: string) => Promise<Guest[]>;
  /** One of its guests, who's about to play. */
  use: (device: string, guest: string) => Promise<Guest | null>;
  add: (device: string, guest: GuestInput) => Promise<Guest>;
  change: (device: string, id: string, guest: GuestInput) => Promise<Guest | null>;
  remove: (device: string, id: string) => Promise<boolean>;
  /** Those nobody has used for too long, and their guests with them. */
  forget: (now: Date) => Promise<void>;
}

export const createDevices = (db: Database): Devices => ({
  async create() {
    const secret = randomBytes(32).toString('base64url');
    const { id } = await db
      .insertInto('app.devices')
      .values({ secret_hash: hashOf(secret) })
      .returning('id')
      .executeTakeFirstOrThrow();
    return { id, secret };
  },

  async find(secret) {
    const device = await db
      .selectFrom('app.devices')
      .select(['id', sql<boolean>`seen_at < now() - interval '1 hour'`.as('stale')])
      .where('secret_hash', '=', hashOf(secret))
      .executeTakeFirst();
    if (device?.stale) {
      await db
        .updateTable('app.devices')
        .set({ seen_at: sql`now()` })
        .where('id', '=', device.id)
        .execute();
    }
    return device?.id ?? null;
  },

  guests: async (device) =>
    db
      .selectFrom('app.guests')
      .select(guestColumns)
      .where('device_id', '=', device)
      .orderBy('used_at', 'desc')
      .execute(),

  use: async (device, guest) =>
    (await db
      .updateTable('app.guests')
      .set({ used_at: sql`now()` })
      .where('id', '=', guest)
      .where('device_id', '=', device)
      .returning(guestColumns)
      .executeTakeFirst()) ?? null,

  async add(device, { name, avatar }) {
    const { count } = await db
      .selectFrom('app.guests')
      .select(sql<number>`count(*)::int`.as('count'))
      .where('device_id', '=', device)
      .executeTakeFirstOrThrow();
    if (count >= limits.guestsPerDevice) {
      throw new Refusal('tooMuch');
    }
    return db
      .insertInto('app.guests')
      .values({ device_id: device, name, avatar })
      .returning(guestColumns)
      .executeTakeFirstOrThrow();
  },

  change: async (device, id, { name, avatar }) =>
    (await db
      .updateTable('app.guests')
      .set({ name, avatar })
      .where('id', '=', id)
      .where('device_id', '=', device)
      .returning(guestColumns)
      .executeTakeFirst()) ?? null,

  async remove(device, id) {
    const { numDeletedRows } = await db
      .deleteFrom('app.guests')
      .where('id', '=', id)
      .where('device_id', '=', device)
      .executeTakeFirst();
    return numDeletedRows > 0n;
  },

  async forget(now) {
    await db
      .deleteFrom('app.devices')
      .where('seen_at', '<', new Date(now.getTime() - keep.device))
      .execute();
  },
});
