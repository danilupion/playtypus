import pg from 'pg';

/** Any number, as long as nothing else on this database uses it: whoever holds it has the rooms. */
const LOCK = 7_529_872;
const BEAT_MS = 5_000;
const RETRY_MS = 2_000;
/**
 * How long Postgres waits for a sign of life before it lets the lock go. Without it, the lock of a server whose machine
 * went without a word would be kept until the network gave up on it, which takes hours.
 */
const SILENT_MS = 15_000;

export interface Log {
  info: (message: string) => void;
  warn: (details: object, message: string) => void;
  error: (details: object, message: string) => void;
}

/** Only the SQLSTATE: a message can carry what was being written. */
export const codeOf = (error: unknown): { code: string } => {
  const { code } = (error ?? {}) as { code?: unknown };
  return { code: typeof code === 'string' ? code : 'none' };
};

export interface Writer {
  readonly epoch: string;
  /** The last word, once everything is saved, and then the next server's turn. */
  close: () => Promise<void>;
}

/**
 * The one server that has the rooms (ADR-0005 §2). It waits for the one before to go, and then raises the epoch, which
 * is what really keeps an old one from writing: the lock only keeps two from starting at once.
 */
export const takeOver = async (
  connectionString: string,
  log: Log,
  now = Date.now,
): Promise<Writer> => {
  let closing = false;

  const lock = async (): Promise<pg.Client> => {
    for (;;) {
      const client = new pg.Client({
        connectionString,
        application_name: 'playtypus-writer',
        keepAlive: true,
        options: `-c idle_session_timeout=${SILENT_MS}`,
      });
      client.on('error', () => undefined);
      try {
        await client.connect();
        const { rows } = await client.query<{ mine: boolean }>(
          'SELECT pg_try_advisory_lock($1) AS mine',
          [LOCK],
        );
        if (rows[0]?.mine) {
          return client;
        }
        log.info('Another server has the rooms: waiting for it to go');
      } catch (error) {
        log.warn(codeOf(error), 'The database does not answer: trying again');
      }
      await client.end().catch(() => undefined);
      await new Promise((resolve) => setTimeout(resolve, closing ? 0 : RETRY_MS));
      if (closing) {
        throw new Error('Closed while waiting for the rooms');
      }
    }
  };

  let client = await lock();
  const { rows } = await client.query<{ epoch: string }>(
    'INSERT INTO app.writers (started_at, seen_at) VALUES ($1, $1) RETURNING epoch',
    [new Date(now())],
  );
  const epoch = rows[0]?.epoch;
  if (epoch === undefined) {
    throw new Error('No epoch');
  }

  const beat = async (): Promise<void> => {
    await client.query('UPDATE app.writers SET seen_at = $1 WHERE epoch = $2', [
      new Date(now()),
      epoch,
    ]);
  };
  let again: Promise<void> | null = null;
  const beating = setInterval(() => {
    // The lock goes with its connection. Lost, it's taken again, and a newer server would have refused our writes.
    again ??= beat()
      .catch(async (error: unknown) => {
        log.warn(codeOf(error), 'The connection that holds the rooms was lost');
        await client.end().catch(() => undefined);
        client = await lock();
      })
      .catch(() => undefined)
      .finally(() => {
        again = null;
      });
  }, BEAT_MS);

  return {
    epoch,
    async close() {
      closing = true;
      clearInterval(beating);
      await again;
      await beat().catch(() => undefined);
      await client.end().catch(() => undefined);
    },
  };
};
