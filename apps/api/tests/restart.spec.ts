import { randomUUID } from 'node:crypto';
import { connect, createServer, type Socket } from 'node:net';
import { afterAll, describe, expect, it } from 'vitest';

import { createDevices } from '../src/devices/store.js';
import { takeOver } from '../src/writer.js';
import { Browser, databaseUrl, db, type Page, quiet, startServer } from './fixtures.js';

afterAll(async () => db.destroy());

const faces = (page: Page): (string | null)[] => {
  const board = page.view.match?.view as { cards: { face: string | null }[] } | undefined;
  return board?.cards.map(({ face }) => face) ?? [];
};

describe.each(['told to stop', 'killed'] as const)('A server that is %s', (how) => {
  it('is followed by another where the match goes on, with everyone in their seats', async () => {
    const first = await startServer();
    const [a, b] = [new Browser(first), new Browser(first)];
    await a.call('POST', '/me');
    const code = await a.room();
    const ana = await a.sit(code, 'Ana');
    const bruno = await b.sit(code, 'Bruno');
    await ana.page.do({ kind: 'start' });
    const player = ana.page.view.match?.waiting[0] === ana.seat ? ana : bruno;
    const what = { kind: 'move', seat: player.seat, move: { kind: 'turnOver', card: 4 } } as const;
    expect(await player.page.do(what, 'the-move')).toBeNull();
    const before = faces(player.page);
    expect(before.filter(Boolean)).toHaveLength(1);

    if (how === 'told to stop') {
      await first.stop();
      expect(ana.page.bye).toBe('restarting');
      await ana.page.until('the end', () => ana.page.closed);
      expect(ana.page.closed).toBe(1012);
    } else {
      // What was changed last has had the time a write takes, and no more.
      await new Promise((resolve) => setTimeout(resolve, 100));
      await first.kill();
    }

    const second = await startServer();
    expect(Number(second.writer.epoch)).toBeGreaterThan(Number(first.writer.epoch));
    a.server = second;
    b.server = second;
    // Both at once, as it happens.
    const [anaBack, brunoBack] = await Promise.all([a.open(code), b.open(code)]);
    expect(second.hub.size).toBe(1);
    await anaBack.until('everyone', () => anaBack.view.match?.running);
    for (const page of [anaBack, brunoBack]) {
      expect(page.bye).toBeUndefined();
      expect(faces(page)).toEqual(before);
      expect(page.view.seats.map(({ name, away }) => [name, away])).toEqual([
        ['Ana', false],
        ['Bruno', false],
      ]);
      expect(page.view.match?.waiting).toEqual([player.seat]);
    }

    // The same message again, because its answer may not have arrived: the same answer, and nothing happens.
    const again = player === ana ? anaBack : brunoBack;
    expect(await again.do(what, 'the-move')).toBeNull();
    expect(faces(again)).toEqual(before);
    expect(await again.do(what, 'another-move')).toBe('notThatCard');

    // The one before has no say any more.
    if (how === 'killed') {
      const saved = await first.rooms.save(
        randomUUID(),
        { ...JSON.parse(JSON.stringify({ code: 'BCD234' })) } as never,
        { savedAt: Date.now(), usedAt: Date.now() },
      );
      expect(saved).toBe(false);
    }
    await second.stop();
  });
});

it('Two servers never have the rooms at the same time', async () => {
  const first = await startServer();
  let isIn = false;
  const second = startServer().then((server) => {
    isIn = true;
    return server;
  });
  await new Promise((resolve) => setTimeout(resolve, 300));
  expect(isIn).toBe(false);
  await first.stop();
  await (await second).stop();
});

it('A server whose machine vanished doesn’t keep the rooms', { timeout: 30_000 }, async () => {
  // Between it and Postgres there's a wire, and one day nothing goes through it any more: neither end is told.
  const real = new URL(databaseUrl());
  const ends: Socket[] = [];
  const wire = createServer((near) => {
    const far = connect(Number(real.port || 5432), real.hostname);
    ends.push(near, far);
    for (const end of [near, far]) {
      end.on('error', () => undefined);
    }
    near.pipe(far).pipe(near);
  });
  await new Promise<void>((resolve) => wire.listen(0, '127.0.0.1', resolve));
  const through = new URL(real);
  through.hostname = '127.0.0.1';
  through.port = String((wire.address() as { port: number }).port);
  const vanished = await takeOver(through.href, quiet);
  for (const end of ends) {
    end.unpipe();
    end.pause();
  }

  const next = await startServer();
  expect(Number(next.writer.epoch)).toBeGreaterThan(Number(vanished.epoch));
  await next.stop();

  const closed = vanished.close();
  wire.close();
  for (const end of ends) {
    end.destroy();
  }
  await closed;
});

it('Old rooms and devices are deleted, and nothing else', async () => {
  const server = await startServer();
  const [idle, used] = [new Browser(server), new Browser(server)];
  await idle.guest('Ana');
  await used.guest('Bruno');
  const [oldCode, newCode] = [await idle.room(), await used.room()];
  const long = new Date(Date.now() - 49 * 60 * 60_000);
  await db.updateTable('app.rooms').set({ used_at: long }).where('code', '=', oldCode).execute();
  const count = async (): Promise<number> =>
    (
      await db
        .selectFrom('app.rooms')
        .select('id')
        .where('code', 'in', [oldCode, newCode])
        .execute()
    ).length;
  await server.rooms.forget(new Date(), server.hub.ids());
  expect(await count()).toBe(2);
  await server.rooms.forget(new Date(), []);
  expect(await count()).toBe(1);

  const devices = createDevices(db);
  const secret = idle.cookie.split('=')[1] ?? '';
  const id = await devices.find(secret);
  await db
    .updateTable('app.devices')
    .set({ seen_at: new Date(Date.now() - 91 * 24 * 60 * 60_000) })
    .where('id', '=', id)
    .execute();
  await devices.forget(new Date());
  expect(await devices.find(secret)).toBeNull();
  expect(await devices.find(used.cookie.split('=')[1] ?? '')).not.toBeNull();
  await server.stop();
});
