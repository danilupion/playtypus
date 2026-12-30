import type { RoomView } from '@playtypus/room/view';

import { type FromServer, PROTOCOL } from '@playtypus/protocol/live';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { type Ears, Live, type Socket } from './connection';

class FakeSocket implements Socket {
  isClosed = false;
  readonly said: { kind: string; id?: string }[] = [];
  readonly #ears: Ears;

  constructor(ears: Ears) {
    this.#ears = ears;
  }

  send(text: string): void {
    this.said.push(JSON.parse(text) as { kind: string });
  }

  close(): void {
    this.isClosed = true;
  }

  opens(): void {
    this.#ears.opened();
  }

  fails(): void {
    this.#ears.closed();
  }

  tell(message: FromServer): void {
    this.#ears.heard(JSON.stringify(message));
  }
}

const view = { code: 'BCD234' } as RoomView;
const room = (seq: number, epoch = 1): FromServer => ({
  kind: 'room',
  epoch,
  seq,
  view,
  news: [{ kind: 'nudge', seat: `s${seq}` }],
});

const setUp = () => {
  const sockets: FakeSocket[] = [];
  const introduce = vi.fn(async () => Promise.resolve());
  const live = new Live(
    'BCD234',
    {},
    {
      open: (ears) => {
        const socket = new FakeSocket(ears);
        sockets.push(socket);
        return socket;
      },
      introduce,
      now: () => 0,
      random: () => 0.5,
    },
  );
  live.start();
  const last = (): FakeSocket => sockets.at(-1) as FakeSocket;
  return { live, sockets, last, introduce };
};

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('The connection', () => {
  it('says which room first, and shows what it hears', () => {
    const { live, last } = setUp();
    last().opens();
    expect(last().said).toEqual([{ kind: 'join', protocol: PROTOCOL, code: 'BCD234', tv: false }]);
    last().tell(room(5));
    expect(live.seen).toMatchObject({ view, news: [], lost: false });
  });

  it('gives the news only when none is missing', () => {
    const { live, last } = setUp();
    last().opens();
    const heard = [room(5), room(6), room(8), room(9), room(10, 2)].map((message) => {
      last().tell(message);
      return live.seen.news.length;
    });
    expect(heard).toEqual([0, 1, 0, 1, 0]);
  });

  it('comes back at once, and says so only if it takes long', async () => {
    const { live, sockets, last } = setUp();
    last().opens();
    last().tell(room(1));
    last().fails();
    await vi.advanceTimersByTimeAsync(0);
    expect(sockets).toHaveLength(2);
    last().fails();
    await vi.advanceTimersByTimeAsync(499);
    expect(sockets).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(sockets).toHaveLength(3);
    expect(live.seen.lost).toBe(false);
    await vi.advanceTimersByTimeAsync(500);
    expect(live.seen.lost).toBe(true);
    last().opens();
    last().tell(room(4));
    expect(live.seen.lost).toBe(false);
  });

  it('introduces itself again when it is not even let in', async () => {
    const { last, introduce } = setUp();
    last().fails();
    await vi.advanceTimersByTimeAsync(0);
    expect(introduce).not.toHaveBeenCalled();
    last().fails();
    await vi.advanceTimersByTimeAsync(500);
    expect(introduce).toHaveBeenCalledTimes(1);
  });

  it('asks again for what was not answered, with the same id', async () => {
    const { live, last } = setUp();
    last().opens();
    last().tell(room(1));
    const done = live.do({ kind: 'start' });
    const [, asked] = last().said;
    last().fails();
    const later = live.do({ kind: 'toLobby' });
    await vi.advanceTimersByTimeAsync(0);
    last().opens();
    expect(last().said.map(({ kind }) => kind)).toEqual(['join', 'do', 'do']);
    expect(last().said[1]?.id).toBe(asked?.id);
    last().tell({ kind: 'done', id: asked?.id ?? '', refused: null });
    last().tell({ kind: 'done', id: last().said[2]?.id ?? '', refused: 'onlyTheHost' });
    expect([await done, await later]).toEqual([null, 'onlyTheHost']);
  });

  it('asks if anyone is there after a long silence, or when it is looked at again', async () => {
    const { live, sockets, last } = setUp();
    last().opens();
    last().tell(room(1));
    await vi.advanceTimersByTimeAsync(25_000);
    expect(last().said.at(-1)).toEqual({ kind: 'ping' });
    last().tell({ kind: 'pong' });
    await vi.advanceTimersByTimeAsync(2_000);
    expect(sockets).toHaveLength(1);
    live.check();
    await vi.advanceTimersByTimeAsync(1_501);
    expect(sockets[0]?.isClosed).toBe(true);
    expect(sockets).toHaveLength(2);
  });

  it('does not come back from a goodbye, except while the server restarts', async () => {
    const { live, sockets, last } = setUp();
    last().opens();
    last().tell({ kind: 'bye', why: 'restarting' });
    await vi.advanceTimersByTimeAsync(0);
    expect(sockets).toHaveLength(2);
    last().opens();
    const asked = live.do({ kind: 'start' });
    last().tell({ kind: 'bye', why: 'removed' });
    expect(await asked).toBe('removed');
    await vi.advanceTimersByTimeAsync(60_000);
    expect(sockets).toHaveLength(2);
    expect(live.seen.bye).toBe('removed');
    live.start();
    expect(sockets).toHaveLength(3);
  });
});
