import type { Lobby, Me } from '@playtypus/protocol/http';

import { PROTOCOL } from '@playtypus/protocol/live';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { limits } from '../src/limits.js';
import { Browser, db, type Page, type Server, startServer } from './fixtures.js';

let server: Server;
beforeAll(async () => {
  server = await startServer();
});
afterAll(async () => {
  await server.stop();
  await db.destroy();
});

/** Two people in a room, on their own phones, playing the classic. */
const pair = async (): Promise<{ code: string; ana: Seated; bruno: Seated }> => {
  const [a, b] = [new Browser(server), new Browser(server)];
  await a.call('POST', '/me');
  const code = await a.room();
  const ana = { browser: a, ...(await a.sit(code, 'Ana')) };
  const bruno = { browser: b, ...(await b.sit(code, 'Bruno')) };
  expect(await ana.page.do({ kind: 'start' })).toBeNull();
  return { code, ana, bruno };
};
interface Seated {
  browser: Browser;
  page: Page;
  seat: string;
}
const whoPlays = (...seated: Seated[]): Seated => {
  const [turn] = seated[0]?.page.view.match?.waiting ?? [];
  const player = seated.find(({ seat }) => seat === turn);
  if (!player) {
    throw new Error('Nobody plays');
  }
  return player;
};
const cards = (page: Page): { face: string | null }[] => {
  const board = page.view.match?.view as { cards: { face: string | null }[] } | undefined;
  return board?.cards ?? [];
};

describe('A device', () => {
  it('gets its cookie once, and its guests are only its own', async () => {
    const browser = new Browser(server);
    expect((await browser.call<Me>('POST', '/me')).body).toEqual({ guests: [] });
    const { cookie } = browser;
    const guest = await browser.guest('Ana', 3);
    expect(guest).toEqual({ id: guest.id, name: 'Ana', avatar: 3 });
    expect((await browser.call<Me>('POST', '/me')).body).toEqual({ guests: [guest] });
    expect(browser.cookie).toBe(cookie);

    const other = new Browser(server);
    await other.call('POST', '/me');
    const change = { name: 'Eva', avatar: 4 };
    expect((await other.call('PUT', `/guests/${guest.id}`, change)).status).toBe(404);
    expect((await other.call('DELETE', `/guests/${guest.id}`)).status).toBe(404);
    expect((await browser.call('PUT', `/guests/${guest.id}`, change)).body).toEqual({
      id: guest.id,
      ...change,
    });
    expect((await browser.call('DELETE', `/guests/${guest.id}`)).status).toBe(204);
    expect((await browser.call<Me>('POST', '/me')).body.guests).toEqual([]);
  });

  it('has a cookie no script can read', async () => {
    const response = await fetch(`${server.url}/api/me`, {
      method: 'POST',
      headers: { origin: 'http://localhost:3000', 'content-type': 'application/json' },
      body: '{}',
    });
    expect(response.headers.getSetCookie()[0]).toMatch(
      /^playtypus=[\w-]{43}; Max-Age=7776000; Path=\/; HttpOnly; SameSite=Lax$/,
    );
  });

  it('is asked for what makes sense', async () => {
    const browser = new Browser(server);
    expect((await browser.call('POST', '/guests', { name: 'Ana', avatar: 1 })).status).toBe(404);
    await browser.call('POST', '/me');
    for (const wrong of [
      {},
      { name: '', avatar: 1 },
      { name: 'Ana', avatar: 17 },
      { name: 'a\nb', avatar: 1 },
    ]) {
      expect((await browser.call('POST', '/guests', wrong)).status).toBe(400);
    }
    expect((await browser.call('PUT', '/guests/nobody', { name: 'Ana', avatar: 1 })).status).toBe(
      400,
    );
  });
});

describe('Other sites', () => {
  it('can neither write nor listen', async () => {
    const browser = new Browser(server);
    await browser.call('POST', '/me');
    const elsewhere = { origin: 'https://elsewhere.example.test' };
    expect((await browser.call('POST', '/rooms', {}, elsewhere)).status).toBe(403);
    expect(await browser.refusedWith(elsewhere)).toBe(403);
    expect(await browser.refusedWith({ origin: '' })).toBe(403);
    expect(await browser.refusedWith({ cookie: '' })).toBe(401);
    expect(await browser.refusedWith({ cookie: 'playtypus=made-up' })).toBe(401);
  });
});

describe('A room', () => {
  it('is joined by its code however it is typed, and everyone sees the same from their own side', async () => {
    const { code, ana, bruno } = await pair();
    const late = await new Browser(server).guest('Carla').then(async () => {
      const browser = new Browser(server);
      await browser.call('POST', '/me');
      return browser.open(` ${code.slice(0, 3).toLowerCase()}-${code.slice(3)}`);
    });
    expect(late.view.seats.map(({ name, mine }) => [name, mine])).toEqual([
      ['Ana', false],
      ['Bruno', false],
    ]);
    const player = whoPlays(ana, bruno);
    const other = player === ana ? bruno : ana;
    const move = { kind: 'turnOver', card: 7 };
    expect(await other.page.do({ kind: 'move', seat: other.seat, move })).toBe('notYourTurn');
    expect(await other.page.do({ kind: 'move', seat: player.seat, move })).toBe('notYourSeat');
    expect(await player.page.do({ kind: 'move', seat: player.seat, move })).toBeNull();
    await late.until('the card', () => cards(late)[7]?.face);
    expect(cards(late).filter(({ face }) => face !== null)).toHaveLength(1);
    const last = late.heard.findLast((message) => message.kind === 'room');
    expect(last?.news).toMatchObject([{ kind: 'game', events: [{ kind: 'turnedOver', card: 7 }] }]);
  });

  it('numbers what it says, one by one', async () => {
    const { ana } = await pair();
    await ana.page.do({ kind: 'react', seat: ana.seat, reaction: 'wow' });
    const numbers = ana.page.heard.flatMap((each) => (each.kind === 'room' ? each.seq : []));
    expect(numbers).toEqual(numbers.map((_, index) => (numbers[0] ?? 0) + index));
  });

  it('is in the lobby once the host says so', async () => {
    const { code, ana, bruno } = await pair();
    const listed = async (): Promise<boolean> =>
      (await ana.browser.call<Lobby>('GET', '/rooms')).body.rooms.some(
        (room) => room.code === code,
      );
    expect(await listed()).toBe(false);
    expect(await bruno.page.do({ kind: 'list', listed: true })).toBe('onlyTheHost');
    expect(await ana.page.do({ kind: 'list', listed: true })).toBeNull();
    expect(await listed()).toBe(true);
  });

  it('with a new code is found by that one, and not by the old', async () => {
    const { code, ana, bruno } = await pair();
    expect(await ana.page.do({ kind: 'newCode' })).toBeNull();
    await bruno.page.until('the new code', () => bruno.page.view.code !== code);
    const other = new Browser(server);
    await other.call('POST', '/me');
    expect((await other.open(code)).bye).toBe('noSuchRoom');
    expect((await other.open(bruno.page.view.code)).bye).toBeUndefined();
  });

  it('says goodbye to whoever is removed, and to every page of whoever leaves', async () => {
    const { code, ana, bruno } = await pair();
    const second = await bruno.browser.open(code);
    expect(await ana.page.do({ kind: 'remove', seat: bruno.seat })).toBeNull();
    for (const page of [bruno.page, second]) {
      expect(await page.until('a goodbye', () => page.bye)).toBe('removed');
    }
    expect((await bruno.browser.open(code)).bye).toBe('removed');
    const own = await ana.browser.open(code);
    ana.page.send({ kind: 'do', id: 'bye', what: { kind: 'leave' } });
    expect(await own.until('a goodbye', () => own.bye)).toBe('left');
  });

  it('lets somebody come back on another connection, to the same seat', async () => {
    const { code, ana, bruno } = await pair();
    bruno.page.drop();
    const back = await bruno.browser.open(code);
    expect(back.view.seats.find(({ mine }) => mine)?.name).toBe('Bruno');
    expect(back.view.match).not.toBeNull();
    expect(ana.page.view.seats[1]?.away).toBe(false);
  });
});

describe('Limits', () => {
  it('a wrong code can be tried ten times, but nobody is put out of the room they are in', async () => {
    const { code, bruno } = await pair();
    const guesser = new Browser(server);
    guesser.address = bruno.browser.address;
    await guesser.call('POST', '/me');
    for (let attempt = 0; attempt < limits.wrongCodes.count; attempt += 1) {
      const page = await guesser.open(attempt % 2 === 0 ? 'BCD234' : 'nonsense');
      expect(page.bye).toBe('noSuchRoom');
    }
    expect((await guesser.open(code)).bye).toBe('tooMuch');
    bruno.page.drop();
    expect((await bruno.browser.open(code)).bye).toBeUndefined();
  });

  it('too much at once, too long, or nonsense, and it hangs up', async () => {
    const { code } = await pair();
    const browser = new Browser(server);
    await browser.call('POST', '/me');
    const fast = await browser.open(code);
    for (let count = 0; count < 60; count += 1) {
      fast.send({ kind: 'ping' });
    }
    expect(await fast.until('a goodbye', () => fast.bye)).toBe('tooMuch');
    const long = await browser.open(code);
    long.send(JSON.stringify({ kind: 'ping', padding: 'x'.repeat(5_000) }));
    expect(await long.until('the end', () => long.closed)).toBe(1009);
    for (const nonsense of [
      '{',
      '[]',
      '{"kind":"do"}',
      `{"kind":"join","protocol":${PROTOCOL},"code":"BCD234","tv":false}`,
    ]) {
      const page = await browser.open(code);
      page.send(nonsense);
      expect(await page.until('a goodbye', () => page.bye)).toBe('nonsense');
      await page.until('the end', () => page.closed);
    }
  });

  it('a page older than the server is told to reload', async () => {
    const { code } = await pair();
    const browser = new Browser(server);
    await browser.call('POST', '/me');
    expect((await browser.open(code, 0)).bye).toBe('reload');
  });

  it('reactions, one a second or so', async () => {
    const { ana } = await pair();
    const react = async (): Promise<string | null> =>
      ana.page.do({ kind: 'react', seat: ana.seat, reaction: 'clap' });
    expect([await react(), await react(), await react()]).toEqual([null, null, 'slowDown']);
  });

  it('five pages for each device, and no more', async () => {
    const { code } = await pair();
    const browser = new Browser(server);
    await browser.call('POST', '/me');
    const pages: Page[] = [];
    for (let count = 0; count < limits.connections.perDevice; count += 1) {
      pages.push(await browser.open(code));
    }
    expect(pages.map((page) => page.bye)).toEqual(pages.map(() => undefined));
    expect((await browser.open(code)).bye).toBe('tooMuch');
    pages[0]?.drop();
    await pages[0]?.until('the end', () => pages[0]?.closed !== null);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect((await browser.open(code)).bye).toBeUndefined();
  });

  it('three rooms with somebody in them for each device, and ten new ones an hour for each address', async () => {
    const browser = new Browser(server);
    await browser.call('POST', '/me');
    for (let count = 0; count < limits.rooms.perDevice; count += 1) {
      await browser.open(await browser.room());
    }
    expect((await browser.call('POST', '/rooms')).status).toBe(429);

    const another = new Browser(server);
    await another.call('POST', '/me');
    const statuses: number[] = [];
    for (let count = 0; count <= limits.rooms.perAddressAnHour; count += 1) {
      statuses.push((await another.call('POST', '/rooms')).status);
    }
    expect(statuses).toEqual([...Array.from({ length: 10 }, () => 200), 429]);
  });
});
