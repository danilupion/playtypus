import type { Guest, NewRoom } from '@playtypus/protocol/http';
import type { Bye, FromServer } from '@playtypus/protocol/live';
import type { Request } from '@playtypus/room/commands';
import type { RoomView } from '@playtypus/room/view';
import type { FastifyInstance } from 'fastify';

import { createDatabase } from '@playtypus/db/client';
import { LIVE_PATH, PROTOCOL } from '@playtypus/protocol/live';
import { randomInt } from 'node:crypto';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import WebSocket from 'ws';

import type { Writer } from '../src/writer.js';

import { buildApp } from '../src/app.js';
import { createDevices } from '../src/devices/store.js';
import { Hub } from '../src/rooms/hub.js';
import { createRooms, type Rooms } from '../src/rooms/store.js';
import { takeOver } from '../src/writer.js';

const envFile = fileURLToPath(new URL('../../../.env', import.meta.url));
if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

export const databaseUrl = (): string => {
  const value = process.env.TEST_APP_DATABASE_URL;
  if (!value) {
    throw new Error(
      'TEST_APP_DATABASE_URL is not set. Copy .env.example to .env and run `pnpm db:up`.',
    );
  }
  return value;
};

export const ORIGIN = 'http://localhost:3000';
export const quiet = { info: () => undefined, warn: () => undefined, error: () => undefined };

export const db = createDatabase({ connectionString: databaseUrl(), maxConnections: 6 });

export interface Server {
  readonly app: FastifyInstance;
  readonly hub: Hub;
  readonly rooms: Rooms;
  readonly writer: Writer;
  readonly url: string;
  replaced: number;
  stop: () => Promise<void>;
  /** As if its machine had gone: nothing's saved, nobody's told, and the lock goes with it. */
  kill: () => Promise<void>;
}

export const startServer = async (): Promise<Server> => {
  const writer = await takeOver(databaseUrl(), quiet);
  const devices = createDevices(db);
  const rooms = createRooms(db, writer.epoch);
  const hub = new Hub({
    rooms,
    devices,
    epoch: writer.epoch,
    log: quiet,
    onReplaced: () => {
      server.replaced += 1;
    },
  });
  const app = await buildApp({ appOrigin: ORIGIN, devices, hub });
  const server: Server = {
    app,
    hub,
    rooms,
    writer,
    url: await app.listen({ port: 0, host: '127.0.0.1' }),
    replaced: 0,
    async stop() {
      await hub.stop();
      await writer.close();
      await app.close();
    },
    async kill() {
      await writer.close();
      await app.close();
    },
  };
  return server;
};

const within = async <T>(what: string, promise: Promise<T>): Promise<T> => {
  let timer: NodeJS.Timeout | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`Never came: ${what}`));
    }, 4_000);
  });
  return Promise.race([promise, late]).finally(() => {
    clearTimeout(timer);
  });
};

/** An open page. */
export class Page {
  readonly heard: FromServer[] = [];
  readonly #socket: WebSocket;
  #wake: (() => void)[] = [];
  #ids = 0;
  closed: number | null = null;

  constructor(socket: WebSocket) {
    this.#socket = socket;
    socket.on('message', (data: Buffer) => {
      this.heard.push(JSON.parse(data.toString()) as FromServer);
      this.#stir();
    });
    socket.on('close', (code) => {
      this.closed = code;
      this.#stir();
    });
    socket.on('error', () => undefined);
  }

  #stir(): void {
    const wake = this.#wake;
    this.#wake = [];
    for (const each of wake) {
      each();
    }
  }

  async until<T>(what: string, look: () => T | null | undefined | false): Promise<T> {
    return within(
      what,
      (async () => {
        for (;;) {
          const seen = look();
          if (seen !== null && seen !== undefined && seen !== false) {
            return seen;
          }
          await new Promise<void>((resolve) => {
            this.#wake.push(resolve);
          });
        }
      })(),
    );
  }

  get view(): RoomView {
    const last = this.heard.findLast((message) => message.kind === 'room');
    if (!last) {
      throw new Error('Nothing seen yet');
    }
    return last.view;
  }

  get bye(): Bye | undefined {
    return this.heard.find((message) => message.kind === 'bye')?.why;
  }

  send(message: unknown): void {
    this.#socket.send(typeof message === 'string' ? message : JSON.stringify(message));
  }

  /** Asks for something and gives back the refusal, or null. */
  async do(what: Request, id = `m${(this.#ids += 1)}-${randomInt(1e9)}`): Promise<string | null> {
    this.send({ kind: 'do', id, what });
    const before = this.heard.length;
    return this.until(`an answer to ${what.kind}`, () => {
      const answer = this.heard
        .slice(before)
        .find((each) => each.kind === 'done' && each.id === id);
      return answer?.kind === 'done' ? { refused: answer.refused } : null;
    }).then(({ refused }) => refused);
  }

  drop(): void {
    this.#socket.terminate();
  }
}

/** A browser, at a home of its own (documentation range, RFC 3849). */
export class Browser {
  cookie = '';
  address = `2001:db8:${randomInt(65_536).toString(16)}:${randomInt(65_536).toString(16)}::1`;

  constructor(public server: Server) {}

  async call<T>(
    method: 'GET' | 'POST' | 'PUT' | 'DELETE',
    path: string,
    body: unknown = {},
    headers: Record<string, string> = {},
  ): Promise<{ status: number; body: T }> {
    const response = await fetch(`${this.server.url}/api${path}`, {
      method,
      headers: {
        origin: ORIGIN,
        'x-forwarded-for': this.address,
        cookie: this.cookie,
        ...(method === 'GET' ? {} : { 'content-type': 'application/json' }),
        ...headers,
      },
      ...(method === 'GET' ? {} : { body: JSON.stringify(body) }),
    });
    const [cookie] = response.headers.getSetCookie();
    this.cookie = cookie?.split(';')[0] ?? this.cookie;
    const text = await response.text();
    return { status: response.status, body: (text ? JSON.parse(text) : null) as T };
  }

  /** Somebody who plays on it. */
  async guest(name: string, avatar = 1): Promise<Guest> {
    if (!this.cookie) {
      await this.call('POST', '/me');
    }
    return (await this.call<Guest>('POST', '/guests', { name, avatar })).body;
  }

  async room(): Promise<string> {
    return (await this.call<NewRoom>('POST', '/rooms')).body.code;
  }

  connect(headers: Record<string, string> = {}): WebSocket {
    return new WebSocket(`${this.server.url.replace('http', 'ws')}${LIVE_PATH}`, {
      headers: { origin: ORIGIN, 'x-forwarded-for': this.address, cookie: this.cookie, ...headers },
    });
  }

  /** The status it's refused with before it's open. */
  async refusedWith(headers: Record<string, string>): Promise<number | undefined> {
    const socket = this.connect(headers);
    socket.on('error', () => undefined);
    return within(
      'a refusal',
      new Promise((resolve) => {
        socket.on('unexpected-response', (_, response) => {
          resolve(response.statusCode);
          socket.terminate();
        });
      }),
    );
  }

  async open(code: string, protocol: number = PROTOCOL): Promise<Page> {
    const socket = this.connect();
    const page = new Page(socket);
    await within('an open socket', new Promise((resolve) => socket.once('open', resolve)));
    page.send({ kind: 'join', protocol, code, tv: false });
    await page.until('the room, or a goodbye', () => page.heard.length > 0);
    return page;
  }

  /** Comes in and sits down. */
  async sit(code: string, name: string): Promise<{ page: Page; seat: string }> {
    const guest = await this.guest(name);
    const page = await this.open(code);
    const refused = await page.do({ kind: 'sit', guest: guest.id });
    if (refused !== null) {
      throw new Error(refused);
    }
    const seat = page.view.seats.find((each) => each.mine && each.name === name)?.id ?? '';
    return { page, seat };
  }
}
