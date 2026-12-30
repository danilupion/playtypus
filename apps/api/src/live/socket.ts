import type { Bye, FromServer } from '@playtypus/protocol/live';
import type { RateLimiter } from '@playtypus/visitors/rate-limit';
import type { RawData, WebSocket } from 'ws';

import { readCode } from '@playtypus/protocol/codes';
import { beats, fromBrowser, PROTOCOL } from '@playtypus/protocol/live';
import { createBucket } from '@playtypus/visitors/rate-limit';

import type { Entry, Hub, Visitor } from '../rooms/hub.js';
import type { Log } from '../writer.js';

import { limits } from '../limits.js';
import { codeOf } from '../writer.js';

const PING_EVERY_MS = 20_000;
/** Come back later, and don't. */
const RESTARTING = 1012;
const OVER = 1000;

export interface Caller {
  readonly device: string;
  /** Where they are, for counting wrong codes. */
  readonly network: string;
}

const BYES: Readonly<Record<string, Bye>> = {
  removed: 'removed',
  locked: 'locked',
  full: 'full',
  restarting: 'restarting',
};

export const closeWith = (socket: WebSocket, why: Bye): void => {
  socket.close(why === 'restarting' ? RESTARTING : OVER, why);
};

/** One open page, from its first message to its last (ADR-0004). */
export const attend = (
  socket: WebSocket,
  { device, network }: Caller,
  { hub, wrongCodes, log }: { hub: Hub; wrongCodes: RateLimiter; log: Log },
): void => {
  const takeMessage = createBucket(limits.messages);
  const takeReaction = createBucket({ burst: 2, perSecond: 1000 / limits.reactionEveryMs });
  let entry: Entry | null = null;
  let joining = false;
  let over = false;
  let lastSaid = Date.now();
  let isThere = true;

  const say = (message: FromServer): void => {
    if (socket.readyState !== socket.OPEN) {
      return;
    }
    if (socket.bufferedAmount > limits.unreadBytes) {
      // It isn't reading. It comes back to a fresh view.
      socket.terminate();
      return;
    }
    lastSaid = Date.now();
    socket.send(JSON.stringify(message));
  };
  const bye = (why: Bye): void => {
    if (!over) {
      over = true;
      say({ kind: 'bye', why });
      closeWith(socket, why);
    }
  };
  const visitor: Visitor = { device, say, bye };

  // A page says which room it wants as soon as it's connected. Whatever says nothing isn't one.
  const silent = setTimeout(() => {
    bye('nonsense');
  }, limits.joinWithinMs);

  const join = async (typed: string, tv: boolean): Promise<void> => {
    const code = readCode(typed);
    // Somebody else at home guessing codes doesn't put anyone out of the room they're in.
    if (wrongCodes.isOver(network) && !(code !== null && hub.knows(device, code))) {
      bye('tooMuch');
      return;
    }
    const found = code === null ? null : await hub.join(visitor, code, tv);
    if (!found) {
      wrongCodes.hit(network);
      bye('noSuchRoom');
    } else if (found.refused !== null) {
      bye(BYES[found.refused] ?? 'nonsense');
    } else if (over) {
      // They went while the room was being fetched.
      found.leave();
    } else {
      entry = found;
    }
  };

  const hear = async (data: RawData): Promise<void> => {
    let said: unknown;
    try {
      // A Buffer: `ws` gives nothing else unless it's asked to.
      said = JSON.parse((data as Buffer).toString('utf8'));
    } catch {
      bye('nonsense');
      return;
    }
    const message = fromBrowser.safeParse(said);
    if (!message.success) {
      // A page from before a deploy may say things that aren't said any more.
      const { kind, protocol } = (said ?? {}) as Record<string, unknown>;
      bye(kind === 'join' && protocol !== PROTOCOL ? 'reload' : 'nonsense');
      return;
    }
    switch (message.data.kind) {
      case 'ping':
        say({ kind: 'pong' });
        return;
      case 'join':
        if (message.data.protocol !== PROTOCOL) {
          bye('reload');
        } else if (joining) {
          bye('nonsense');
        } else {
          joining = true;
          clearTimeout(silent);
          await join(message.data.code, message.data.tv);
        }
        return;
      case 'do': {
        const { id, what } = message.data;
        if (!entry || entry.refused !== null) {
          bye('nonsense');
          return;
        }
        const refused =
          what.kind === 'react' && !takeReaction() ? 'slowDown' : await entry.perform(id, what);
        say({ kind: 'done', id, refused });
      }
    }
  };

  // In order: a message waits for the one before, which may be waiting for the database.
  let turn = Promise.resolve();
  let waiting = 0;
  socket.on('message', (data) => {
    if (over) {
      return;
    }
    if (!takeMessage() || waiting > limits.messages.burst) {
      bye('tooMuch');
      return;
    }
    waiting += 1;
    turn = turn
      .then(async () => (over ? undefined : hear(data)))
      .catch((error: unknown) => {
        log.error(codeOf(error), 'A message could not be attended');
        // What went wrong may not the next time: the page comes back and says it again.
        bye('restarting');
      })
      .finally(() => {
        waiting -= 1;
      });
  });

  socket.on('pong', () => {
    isThere = true;
  });
  const pinging = setInterval(() => {
    if (!isThere) {
      socket.terminate();
      return;
    }
    isThere = false;
    socket.ping();
  }, PING_EVERY_MS);
  const speaking = setInterval(() => {
    if (Date.now() - lastSaid >= beats.server - 1000) {
      say({ kind: 'pong' });
    }
  }, 1000);

  // An error is always followed by a close.
  socket.on('error', () => undefined);
  socket.on('close', () => {
    over = true;
    clearTimeout(silent);
    clearInterval(pinging);
    clearInterval(speaking);
    if (entry && entry.refused === null) {
      entry.leave();
    }
  });
};
