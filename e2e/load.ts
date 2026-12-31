// Many rooms of four playing Mnemo at people's pace against one API: how long from a move until everyone at the table
// has seen it. Not part of the checks: it's for knowing where the limit is. `ROOMS=100 SECONDS=20 pnpm load`.
import type { FromServer } from '@playtypus/protocol/live';
import type { RoomView } from '@playtypus/room/view';

import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import WebSocket from 'ws';

import { apiEnv, originOf, STACKS } from './env.ts';

const PROTOCOL = 3;
const ROOMS = Number(process.env.ROOMS ?? 500);
const SECONDS = Number(process.env.SECONDS ?? 30);
/** Between a room's moves. */
const PACE_MS = 2000;
const stack = STACKS.main;
const base = `http://127.0.0.1:${stack.api}`;
const origin = originOf(stack);

const wait = async (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));
const until = async (isTrue: () => boolean, ms = 20_000): Promise<void> => {
  for (const end = performance.now() + ms; !isTrue();) {
    if (performance.now() > end) {
      throw new Error('It never happened');
    }
    await wait(10);
  }
};

class Player {
  view: RoomView | null = null;
  readonly #cookie: string;
  readonly #address: string;
  #socket: WebSocket | null = null;
  #ids = 0;
  heard: (view: RoomView) => void = () => undefined;
  refused = 0;

  private constructor(cookie: string, address: string) {
    this.#cookie = cookie;
    this.#address = address;
  }

  static async arrive(address: string): Promise<Player> {
    const me = await fetch(`${base}/api/me`, {
      method: 'POST',
      headers: { origin, 'x-forwarded-for': address },
    });
    const [cookie = ''] = me.headers.getSetCookie();
    return new Player(cookie.split(';')[0] ?? '', address);
  }

  async post<Answer>(path: string, body?: unknown): Promise<Answer> {
    const answer = await fetch(`${base}/api${path}`, {
      method: 'POST',
      headers: {
        origin,
        cookie: this.#cookie,
        'x-forwarded-for': this.#address,
        ...(body !== undefined && { 'content-type': 'application/json' }),
      },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });
    if (!answer.ok) {
      throw new Error(`${path}: ${answer.status} ${await answer.text()}`);
    }
    return (await answer.json()) as Answer;
  }

  async join(code: string): Promise<void> {
    const socket = new WebSocket(`${base.replace('http', 'ws')}/api/live`, {
      headers: { origin, cookie: this.#cookie, 'x-forwarded-for': this.#address },
    });
    this.#socket = socket;
    socket.on('open', () => {
      socket.send(JSON.stringify({ kind: 'join', protocol: PROTOCOL, code, tv: false }));
    });
    socket.on('message', (data) => {
      const message = JSON.parse((data as Buffer).toString()) as FromServer;
      if (message.kind === 'room') {
        this.view = message.view;
        this.heard(message.view);
      } else if (message.kind === 'done' && message.refused !== null) {
        this.refused += 1;
      } else if (message.kind === 'bye' && !isOver) {
        throw new Error(`Bye: ${message.why}`);
      }
    });
    await until(() => this.view !== null);
  }

  do(what: unknown): void {
    this.#ids += 1;
    this.#socket?.send(JSON.stringify({ kind: 'do', id: `${this.#ids}`, what }));
  }

  close(): void {
    this.#socket?.close();
  }
}

const times: number[] = [];
let isOver = false;

/** A room of four, each at a device of their own. */
const openRoom = async (
  index: number,
): Promise<{ players: Player[]; play: () => Promise<void> }> => {
  const address = `2001:db8:${(index >> 8).toString(16)}:${(index & 255).toString(16)}::1`;
  const players = await Promise.all([1, 2, 3, 4].map(async () => Player.arrive(address)));
  const [host] = players as [Player];
  const { code } = await host.post<{ code: string }>('/rooms');
  for (const [avatar, player] of players.entries()) {
    const guest = { name: `Player ${avatar + 1}`, avatar: avatar + 1 };
    const { id } = await player.post<{ id: string }>('/guests', guest);
    await player.join(code);
    player.do({ kind: 'sit', guest: id });
    await until(() => player.view?.seats.some(({ mine }) => mine) ?? false);
  }
  const play = async (): Promise<void> => {
    await wait(Math.random() * PACE_MS);
    while (!isOver) {
      const next = wait(PACE_MS * (0.8 + Math.random() * 0.4));
      const match = host.view?.match;
      if (!match || match.result) {
        host.do({ kind: 'start' });
      } else {
        const { phase, cards } = match.view as {
          phase: { kind: string; seat: string; open: number[] };
          cards: { face: string | null }[];
        };
        const player = players.find(({ view }) =>
          view?.seats.some(({ id, mine }) => mine && id === phase.seat),
        );
        const down = cards.flatMap(({ face }, place) => (face === null ? [place] : []));
        const place = down[Math.floor(Math.random() * down.length)];
        if (phase.kind === 'turn' && player && place !== undefined) {
          const sent = performance.now();
          await Promise.all(
            players.map(
              async (each) =>
                new Promise<void>((done) => {
                  each.heard = (view) => {
                    const board = view.match?.view as
                      { cards: { face: string | null }[] } | undefined;
                    if (!board || board.cards[place]?.face != null) {
                      each.heard = () => undefined;
                      done();
                    }
                  };
                  if (each === player) {
                    each.do({
                      kind: 'move',
                      seat: phase.seat,
                      move: { kind: 'turnOver', card: place },
                    });
                  }
                  setTimeout(done, 5000);
                }),
            ),
          );
          times.push(performance.now() - sent);
        }
      }
      await next;
    }
  };
  return { players, play };
};

const api = spawn('node', ['dist/server.js'], {
  cwd: fileURLToPath(new URL('../apps/api', import.meta.url)),
  env: { ...process.env, ...apiEnv(stack) },
  stdio: ['ignore', 'inherit', 'inherit'],
});
const memory = (): string => {
  const kilobytes = Number(execFileSync('ps', ['-o', 'rss=', '-p', String(api.pid)]).toString());
  return `${Math.round(kilobytes / 1024)} MB`;
};
const cpu = (): number => {
  const text = execFileSync('ps', ['-o', 'time=', '-p', String(api.pid)])
    .toString()
    .trim();
  return text.split(':').reduce((total, part) => total * 60 + Number(part), 0);
};
try {
  await wait(1500);
  console.log(`An API with nobody: ${memory()}`);
  const rooms: Awaited<ReturnType<typeof openRoom>>[] = [];
  const opening = performance.now();
  // A few at a time: nobody opens hundreds at once.
  const indexes = Array.from({ length: ROOMS }, (_, index) => index);
  await Promise.all(
    Array.from({ length: 10 }, async () => {
      for (let index = indexes.shift(); index !== undefined; index = indexes.shift()) {
        rooms.push(await openRoom(index));
      }
    }),
  );
  console.log(
    `${rooms.length} rooms of four in ${Math.round((performance.now() - opening) / 1000)} s: ${memory()}`,
  );
  const [started, busy] = [performance.now(), cpu()];
  const playing = rooms.map(async ({ play }) => play());
  await wait(SECONDS * 1000);
  isOver = true;
  await Promise.all(playing);
  const seconds = (performance.now() - started) / 1000;
  const sorted = times.toSorted((a, b) => a - b);
  const at = (share: number): string =>
    `${(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] ?? 0).toFixed(1)} ms`;
  const refused = rooms
    .flatMap(({ players }) => players)
    .reduce((sum, each) => sum + each.refused, 0);
  console.log(
    `${sorted.length} moves, ${Math.round(sorted.length / seconds)} a second, until all four saw it: ` +
      `half within ${at(0.5)}, 95% within ${at(0.95)}, 99% within ${at(0.99)}, all within ${at(1)}. ` +
      `Refused: ${refused}. The API used ${Math.round(((cpu() - busy) / seconds) * 100)}% of a core, ${memory()}.`,
  );
  for (const { players } of rooms) {
    for (const player of players) {
      player.close();
    }
  }
} finally {
  api.kill('SIGTERM');
}
