import type { KnockoutView } from '@playtypus/games/knockout/knockout';
import type { MnemoView } from '@playtypus/games/mnemo/mnemo';
import type { FromServer } from '@playtypus/protocol/live';

import pg from 'pg';

import { databaseUrl, STACKS } from '../env.ts';
import { type Device, expect, playMnemo, test } from './people.ts';

type Told = Extract<FromServer, { kind: 'room' }>;
const toldOf = ({ heard }: Device): { text: string; told: Told }[] =>
  heard
    .filter((text) => text.startsWith('{"kind":"room"'))
    .map((text) => ({ text, told: JSON.parse(text) as Told }));

/** What names a device or a guest anywhere: with one, somebody could be followed from room to room, or passed off as. */
const everyId = async (devices: readonly Device[]): Promise<string[]> => {
  const database = new pg.Client({
    connectionString: databaseUrl('TEST_SUPERUSER_DATABASE_URL', STACKS.main.database),
  });
  await database.connect();
  const rows = await database.query<{ id: string }>(
    'SELECT id::text FROM app.devices UNION ALL SELECT id::text FROM app.guests',
  );
  await database.end();
  const cookies = await Promise.all(devices.map(async ({ context }) => context.cookies()));
  return [
    ...rows.rows.map(({ id }) => id),
    ...cookies.flat().flatMap(({ name, value }) => (name === 'playtypus' ? [value] : [])),
  ];
};

/** Each device knows its own guests, and nothing else of the kind: not even who the others are elsewhere. */
const expectNoIds = async (devices: readonly Device[]): Promise<void> => {
  const ids = await everyId(devices);
  expect(ids.length).toBeGreaterThan(devices.length);
  for (const { heard } of devices) {
    const rooms = heard.filter((text) => text.startsWith('{"kind":'));
    expect(rooms.length).toBeGreaterThan(0);
    for (const id of ids) {
      expect(rooms.filter((text) => text.includes(id))).toEqual([]);
    }
  }
};

test('nobody is told what a card is until it’s turned over', async ({ device }) => {
  test.slow();
  const [ana, leo, watcher] = [await device(), await device(), await device()];
  const url = await ana.open('Ana');
  await leo.join(url, 'Leo');
  await watcher.page.goto(url);
  await ana.choose('Quick');
  await ana.start();
  await expect(watcher.board).toBeVisible();
  await playMnemo([ana, leo]);

  for (const each of [ana, leo, watcher]) {
    const all = toldOf(each).filter(({ told }) => told.view.match);
    const boards = all.map(({ told }) => told.view.match?.view as MnemoView);
    const faces = boards.at(-1)?.cards.map(({ face }) => face) ?? [];
    expect(faces.every(Boolean)).toBe(true);
    let hidden = 0;
    for (const [index, { text }] of all.entries()) {
      const board = boards[index];
      const open: readonly number[] =
        board && 'open' in board.phase ? (board.phase.open as readonly number[]) : [];
      const up = new Set<string | null>();
      for (const [place, card] of board?.cards.entries() ?? []) {
        if (card.finder === null && !open.includes(place)) {
          expect(card.face).toBeNull();
          hidden += 1;
        } else {
          up.add(card.face);
        }
      }
      // Nowhere else in the message either: not in the news, nor as something else's name.
      for (const face of new Set(faces)) {
        if (!up.has(face)) {
          expect(text).not.toContain(`"${face}"`);
        }
      }
    }
    expect(hidden).toBeGreaterThan(0);
  }
  await expectNoIds([ana, leo, watcher]);
});

test('nobody is told a hand until all are on the table', async ({ device }) => {
  const [ana, leo, watcher] = [await device(), await device(), await device()];
  const url = await ana.open('Ana');
  await leo.join(url, 'Leo');
  await watcher.page.goto(`${url}/tv`);
  await ana.choose('Knockout');
  await ana.start();
  await ana.page.getByRole('button', { name: /^Rock/ }).click();
  await expect(leo.page.getByText('ready')).toBeVisible();
  await expect(watcher.page.getByText('ready')).toBeVisible();
  await leo.page.getByRole('button', { name: /^Scissors/ }).click();
  await expect(leo.page.getByText('Hands on the table!').first()).toBeVisible();

  const secret = /"(?:rock|paper|scissors)"/;
  let throws = 0;
  for (const each of [ana, leo, watcher]) {
    for (const { told } of toldOf(each)) {
      const view = told.view.match?.view as KnockoutView | undefined;
      if (view?.phase.kind !== 'throw') {
        continue;
      }
      throws += 1;
      const mine = told.view.seats.filter((seat) => seat.mine).map(({ id }) => id);
      expect(mine).toEqual(expect.arrayContaining(Object.keys(view.phase.mine)));
      // Without the list of hands there are, and one's own, there's no hand anywhere.
      const rest = { ...told, view: { ...told.view, match: { ...told.view.match, view: null } } };
      const board = { ...view, hands: [], phase: { ...view.phase, mine: {} } };
      expect(JSON.stringify([rest, board])).not.toMatch(secret);
    }
  }
  expect(throws).toBeGreaterThan(3);
  await expectNoIds([ana, leo, watcher]);
});

test('a page from elsewhere can’t use the room', async ({ device, request }) => {
  const ana = await device();
  await ana.open('Ana');
  const refused = await request.post('/api/rooms', {
    headers: { origin: 'https://elsewhere.test' },
  });
  expect(refused.status()).toBe(403);
  const page = await request.get('/');
  const policy = page.headers()['content-security-policy'] ?? '';
  expect(policy).toContain("default-src 'self'");
  expect(policy).toContain("frame-ancestors 'none'");
  expect(page.headers()['referrer-policy']).toBe('same-origin');
});
