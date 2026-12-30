import type { Database } from '@playtypus/db/client';
import type { Room } from '@playtypus/room/room';

import { sql } from 'kysely';

import { keep } from '../limits.js';

export interface SavedRoom {
  readonly id: string;
  readonly state: unknown;
  /** When its server was last heard of, and when the next one started. The same moment if it's still this one. */
  readonly stoppedAt: number;
  readonly startedAt: number;
}

export interface Rooms {
  /** The room with this code, from now on this server's. */
  load: (code: string) => Promise<SavedRoom | null>;
  /** False if there's a newer server: this one has no say any more. */
  save: (id: string, room: Room, at: { savedAt: number; usedAt: number }) => Promise<boolean>;
  /** Those nobody has been in for too long, but for the ones that are open. */
  forget: (now: Date, open: readonly string[]) => Promise<void>;
}

export const createRooms = (db: Database, epoch: string): Rooms => ({
  async load(code) {
    const { rows } = await sql<{
      id: string;
      state: unknown;
      saved_at: Date;
      seen_at: Date;
      started_at: Date | null;
    }>`
      UPDATE app.rooms AS room SET epoch = ${epoch}
      FROM app.writers AS writer
      WHERE room.code = ${code} AND writer.epoch = room.epoch
      RETURNING room.id, room.state, room.saved_at, writer.seen_at,
        (SELECT later.started_at FROM app.writers AS later WHERE later.epoch > writer.epoch
         ORDER BY later.epoch LIMIT 1) AS started_at
    `.execute(db);
    const [row] = rows;
    if (!row) {
      return null;
    }
    const savedAt = row.saved_at.getTime();
    // A change can be newer than the last thing its server said of itself.
    const stoppedAt = row.started_at ? Math.max(savedAt, row.seen_at.getTime()) : savedAt;
    return {
      id: row.id,
      state: row.state,
      stoppedAt,
      startedAt: row.started_at ? Math.max(stoppedAt, row.started_at.getTime()) : stoppedAt,
    };
  },

  async save(id, room, { savedAt, usedAt }) {
    const { numAffectedRows } = await sql`
      INSERT INTO app.rooms (id, code, state, epoch, saved_at, used_at)
      SELECT ${id}, ${room.code}, ${JSON.stringify(room)}::jsonb, ${epoch}::bigint, ${new Date(savedAt)},
        ${new Date(usedAt)}
      WHERE ${epoch}::bigint = (SELECT max(epoch) FROM app.writers)
      ON CONFLICT (id) DO UPDATE SET code = excluded.code, state = excluded.state, epoch = excluded.epoch,
        saved_at = excluded.saved_at, used_at = excluded.used_at
    `.execute(db);
    return numAffectedRows === 1n;
  },

  async forget(now, open) {
    const long = new Date(now.getTime() - keep.room);
    await sql`DELETE FROM app.rooms WHERE used_at < ${long} AND id <> ALL (${open}::uuid[])`.execute(
      db,
    );
    await sql`
      DELETE FROM app.writers AS writer
      WHERE writer.seen_at < ${long} AND writer.epoch <> ${epoch}::bigint
        AND NOT EXISTS (SELECT FROM app.rooms AS room WHERE room.epoch <= writer.epoch)
    `.execute(db);
  },
});
