import type { WebSocket } from 'ws';

import { PROTOCOL } from '@playtypus/protocol/live';
import { createRateLimiter } from '@playtypus/visitors/rate-limit';
import { EventEmitter } from 'node:events';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import type { Hub } from '../rooms/hub.js';
import type { Log } from '../writer.js';

import { limits } from '../limits.js';
import { attend } from './socket.js';

/** As much of a socket as is used. */
class Line extends EventEmitter {
  readonly OPEN = 1;
  readyState = 1;
  readonly bufferedAmount = 0;
  readonly send = vi.fn<(text: string) => void>();
  readonly ping = vi.fn<() => void>();
  readonly terminate = vi.fn<() => void>();
  readonly close = vi.fn<(code: number, why: string) => void>();
}

/** A page that connects to a room which is still on its way from the database. */
const connect = (): Line => {
  const line = new Line();
  attend(
    line as unknown as WebSocket,
    { device: 'phone', network: 'home' },
    {
      hub: { join: async () => new Promise(() => undefined) } as unknown as Hub,
      wrongCodes: createRateLimiter({ limit: 1, windowMs: 1 }),
      log: { error: vi.fn() } as unknown as Log,
    },
  );
  return line;
};
const say = (line: Line, message: object): void => {
  line.emit('message', Buffer.from(JSON.stringify(message)));
};

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

it("hangs up on whoever doesn't say which room they want", async () => {
  const line = connect();
  await vi.advanceTimersByTimeAsync(limits.joinWithinMs - 1);
  // Saying something else isn't saying it.
  say(line, { kind: 'ping' });
  expect(line.close).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(line.close).toHaveBeenCalledExactlyOnceWith(1000, 'nonsense');
});

it('waits as long as it takes for a room somebody asked for', async () => {
  const line = connect();
  say(line, { kind: 'join', protocol: PROTOCOL, code: 'BCD234', tv: false });
  await vi.advanceTimersByTimeAsync(limits.joinWithinMs);
  expect(line.close).not.toHaveBeenCalled();
});
