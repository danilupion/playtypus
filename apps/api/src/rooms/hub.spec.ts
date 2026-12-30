import type { FromServer } from '@playtypus/protocol/live';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Rooms, SavedRoom } from './store.js';

import { Hub, type Visitor } from './hub.js';

const quiet = { info: () => undefined, warn: () => undefined, error: () => undefined };

/** Rooms kept in memory, and a database that can go away. */
class Shelf implements Rooms {
  isAway = false;
  isOld = false;
  saves = 0;
  readonly kept = new Map<string, { id: string; state: string; at: number }>();

  async load(code: string): Promise<SavedRoom | null> {
    const kept = this.kept.get(code);
    return Promise.resolve(
      kept
        ? { id: kept.id, state: JSON.parse(kept.state), stoppedAt: kept.at, startedAt: kept.at }
        : null,
    );
  }

  async save(
    id: string,
    room: { code: string },
    { savedAt, usedAt }: { savedAt: number; usedAt: number },
  ): Promise<boolean> {
    await Promise.resolve();
    expect([savedAt, usedAt].every(Number.isFinite)).toBe(true);
    if (this.isAway) {
      throw new Error('Away');
    }
    if (this.isOld) {
      return false;
    }
    this.saves += 1;
    this.kept.set(room.code, { id, state: JSON.stringify(room), at: savedAt });
    return true;
  }

  async forget(): Promise<void> {
    return Promise.resolve();
  }
}

const shelf = { current: new Shelf() };
const replaced = vi.fn();
const newHub = (): Hub =>
  new Hub({
    rooms: shelf.current,
    devices: {
      use: async (device, id) => Promise.resolve({ id, name: `${device}-${id}`, avatar: 1 }),
    },
    epoch: '1',
    log: quiet,
    onReplaced: replaced,
  });

const visit = (device: string): Visitor & { heard: FromServer[] } => {
  const heard: FromServer[] = [];
  return {
    device,
    heard,
    say: (message) => void heard.push(message),
    bye: (why) => void heard.push({ kind: 'bye', why }),
  };
};
const last = (visitor: { heard: FromServer[] }): FromServer & { kind: 'room' } => {
  const message = visitor.heard.findLast((each) => each.kind === 'room');
  if (!message) {
    throw new Error('Nothing heard');
  }
  return message;
};

beforeEach(() => {
  vi.useFakeTimers();
  shelf.current = new Shelf();
  replaced.mockReset();
});
afterEach(() => {
  vi.useRealTimers();
});

const inside = async (hub: Hub, code: string, visitor: Visitor) => {
  const entry = await hub.join(visitor, code, false);
  if (!entry || entry.refused !== null) {
    throw new Error('Not in');
  }
  return entry;
};

describe('The hub', () => {
  it('wakes a room by itself when something is due', async () => {
    const hub = newHub();
    const code = await hub.create('ana');
    const ana = visit('ana');
    const entry = await inside(hub, code, ana);
    await entry.perform('1', { kind: 'sit', guest: 'one' });
    await entry.perform('2', { kind: 'sit', guest: 'two' });
    const config = { ...(last(ana).view.config as object), turnSeconds: 10 };
    await entry.perform('3', { kind: 'settings', game: 'mnemo', config });
    expect(await entry.perform('4', { kind: 'start' })).toBeNull();
    const turn = last(ana).view.match?.waiting[0];
    await vi.advanceTimersByTimeAsync(10_000);
    expect(last(ana).view.match?.waiting[0]).toBe(turn);
    await vi.advanceTimersByTimeAsync(400);
    expect(last(ana).view.match?.waiting[0]).not.toBe(turn);
    expect(last(ana).news).toMatchObject([{ kind: 'game', events: [{ kind: 'turn' }] }]);
  });

  it('goes on without the database, and saves everything once it is back', async () => {
    const hub = newHub();
    const code = await hub.create('ana');
    const ana = visit('ana');
    const entry = await inside(hub, code, ana);
    await vi.advanceTimersByTimeAsync(0);
    shelf.current.isAway = true;
    expect(await entry.perform('1', { kind: 'lock', locked: true })).toBeNull();
    expect(await entry.perform('2', { kind: 'theme', theme: 'pool' })).toBeNull();
    await expect(hub.create('bruno')).rejects.toThrow('busy');
    await vi.advanceTimersByTimeAsync(3_000);
    expect(shelf.current.kept.get(code)?.state).toContain('"locked":false');
    shelf.current.isAway = false;
    await vi.advanceTimersByTimeAsync(10_000);
    expect(shelf.current.kept.get(code)?.state).toMatch(/"theme":"pool".*"locked":true/);
  });

  it('says so when there is a newer server', async () => {
    const hub = newHub();
    const code = await hub.create('ana');
    const entry = await inside(hub, code, visit('ana'));
    shelf.current.isOld = true;
    await entry.perform('1', { kind: 'lock', locked: true });
    await vi.advanceTimersByTimeAsync(0);
    expect(replaced).toHaveBeenCalled();
  });

  it('lets go of a room ten minutes after the last one leaves, and finds it again', async () => {
    const hub = newHub();
    const code = await hub.create('ana');
    const entry = await inside(hub, code, visit('ana'));
    await entry.perform('1', { kind: 'theme', theme: 'pool' });
    entry.leave();
    await vi.advanceTimersByTimeAsync(9 * 60_000);
    hub.sweep();
    expect(hub.size).toBe(1);
    await vi.advanceTimersByTimeAsync(61_000);
    hub.sweep();
    expect(hub.size).toBe(0);
    const back = visit('ana');
    await inside(hub, code, back);
    expect(last(back).view).toMatchObject({ theme: 'pool', hosting: true });
  });

  it('saves a room that everyone has left for good, and lets go of it', async () => {
    const hub = newHub();
    const code = await hub.create('ana');
    const ana = visit('ana');
    const entry = await inside(hub, code, ana);
    await entry.perform('1', { kind: 'leave' });
    expect(ana.heard.at(-1)).toEqual({ kind: 'bye', why: 'left' });
    await vi.advanceTimersByTimeAsync(0);
    expect(shelf.current.kept.get(code)?.state).toContain('"devices":{}');
    hub.sweep();
    expect(hub.size).toBe(0);
  });

  it('while it stops, tells whoever comes to wait', async () => {
    const hub = newHub();
    const code = await hub.create('ana');
    await hub.stop();
    expect(await hub.join(visit('bruno'), code, false)).toEqual({ refused: 'restarting' });
    await expect(hub.create('bruno')).rejects.toThrow('busy');
  });
});
