import type { Bye, FromServer } from '@playtypus/protocol/live';
import type { Request } from '@playtypus/room/commands';
import type { World } from '@playtypus/room/happen';
import type { News, Outcome, Room } from '@playtypus/room/room';
import type { Listing } from '@playtypus/room/view';

import { gameById } from '@playtypus/games/games';
import { connect, disconnect, openRoom, perform, tick, wakeAt } from '@playtypus/room/happen';
import { emptySince, refuse, limits as roomLimits } from '@playtypus/room/room';
import { listingOf, newsFor, viewFor } from '@playtypus/room/view';
import { wake } from '@playtypus/room/wake';
import { randomBytes, randomInt, randomUUID } from 'node:crypto';

import type { Devices } from '../devices/store.js';
import type { Log } from '../writer.js';
import type { Rooms } from './store.js';

import { keep, limits } from '../limits.js';
import { Refusal } from '../refusal.js';
import { codeOf } from '../writer.js';
import { drawCode } from './codes.js';

/** The game of a new room. */
const STANDARD = 'mnemo';
const UNIQUE_VIOLATION = '23505';
const LISTED_AT_MOST = 60;
const LONGEST_TIMER_MS = 2 ** 31 - 1;

/** Somebody's open page, as the hub sees it. */
export interface Visitor {
  readonly device: string;
  say: (message: FromServer) => void;
  bye: (why: Bye) => void;
}

interface Open {
  readonly id: string;
  room: Room;
  /** Of the messages about it: a page that misses one knows. */
  seq: number;
  readonly visitors: Set<Visitor>;
  timer: NodeJS.Timeout | undefined;
  unsaved: boolean;
  saving: Promise<void> | null;
}

export interface HubOptions {
  readonly rooms: Rooms;
  readonly devices: Pick<Devices, 'use'>;
  readonly epoch: string;
  readonly log: Log;
  /** There's a newer server: this one must go, and at once. */
  readonly onReplaced: () => void;
  readonly now?: () => number;
}

/**
 * The rooms that are open, whole, in memory: everyone in one hears the same things in the same order. What can happen
 * in a room is `packages/room`; here are the time, the pages that look at it, and saving it.
 */
export class Hub {
  readonly #open = new Map<string, Open>();
  readonly #loading = new Map<string, Promise<Open | null>>();
  readonly #options: HubOptions;
  readonly #now: () => number;
  #stopped = false;

  constructor(options: HubOptions) {
    this.#options = options;
    this.#now = options.now ?? Date.now;
  }

  get size(): number {
    return this.#open.size;
  }

  /** A new room, with this device as its host. It's saved before anyone is told its code. */
  async create(device: string): Promise<string> {
    if (this.#stopped) {
      throw new Refusal('busy');
    }
    const mine = [...this.#open.values()].filter(({ room }) => room.host === device);
    if (mine.length >= limits.rooms.perDevice) {
      // One they left behind makes way for the new one: it's saved, and comes back if anybody asks for it.
      const left = mine.find((open) => open.visitors.size === 0 && !open.saving);
      if (!left) {
        throw new Refusal('tooMuch');
      }
      this.#unload(left);
    }
    if (this.#open.size >= limits.rooms.open) {
      throw new Refusal('full');
    }
    const word = (): number => randomInt(roomLimits.nameWords);
    const room = openRoom(
      { code: this.#freshCode(), name: [word(), word()], device, game: STANDARD },
      this.#world(),
    );
    const open = this.#keep(randomUUID(), room);
    try {
      await this.#save(open);
    } catch (error) {
      this.#options.log.error(codeOf(error), 'A new room could not be saved');
      this.#unload(open);
      throw new Refusal('busy');
    }
    this.#schedule(open);
    return open.room.code;
  }

  /** Whether this device has already been let into this room. */
  knows(device: string, code: string): boolean {
    return this.#open.get(code)?.room.devices[device] !== undefined;
  }

  /** A page comes into a room. Null if there's none with this code. */
  async join(visitor: Visitor, code: string, tv: boolean): Promise<Entry | null> {
    const open = this.#stopped ? null : await this.#find(code);
    if (this.#stopped) {
      return { refused: 'restarting' };
    }
    if (!open) {
      return null;
    }
    const outcome = connect(open.room, visitor.device, { tv }, this.#world());
    if (outcome.refused !== null) {
      this.#commit(open, outcome);
      return { refused: outcome.refused };
    }
    open.visitors.add(visitor);
    this.#commit(open, outcome);
    return {
      refused: null,
      perform: async (id, request) => this.#perform(open, visitor, id, request),
      leave: () => {
        if (open.visitors.delete(visitor) && !this.#stopped) {
          this.#commit(open, disconnect(open.room, visitor.device, this.#world()));
        }
      },
    };
  }

  /** The public lobby: first those that can be joined before their match begins. */
  listings(): Listing[] {
    const all = [...this.#open.values()].flatMap(({ room }) => listingOf(room) ?? []);
    const inTheWay = (listing: Listing): number =>
      Number(listing.full) * 2 + Number(listing.playing);
    return all.toSorted((a, b) => inTheWay(a) - inTheWay(b)).slice(0, LISTED_AT_MOST);
  }

  /** Rooms with nobody in them leave the memory; they're saved. */
  sweep(): void {
    const long = this.#now() - keep.emptyRoom;
    for (const open of this.#open.values()) {
      const empty = emptySince(open.room);
      if (empty !== null && empty <= long && open.visitors.size === 0 && !open.saving) {
        this.#unload(open);
      }
    }
  }

  /** The ids of those in memory, which aren't to be deleted under it. */
  ids(): string[] {
    return [...this.#open.values()].map(({ id }) => id);
  }

  /** Everything is saved as it is, clocks running: the next server knows when this one stopped. */
  async stop(): Promise<void> {
    this.#stopped = true;
    const all = [...this.#open.values()];
    for (const open of all) {
      clearTimeout(open.timer);
    }
    await Promise.all(
      all.map(async (open) => {
        await open.saving?.catch(() => undefined);
        if (open.unsaved) {
          await this.#write(open).catch((error: unknown) => {
            this.#options.log.error(codeOf(error), 'A room could not be saved before stopping');
          });
        }
      }),
    );
    for (const { visitors } of all) {
      for (const visitor of visitors) {
        visitor.bye('restarting');
      }
    }
  }

  #world(): World {
    return {
      games: gameById,
      now: this.#now(),
      seed: () => ({ seed: randomBytes(32).toString('hex'), used: 0 }),
      code: () => this.#freshCode(),
    };
  }

  #freshCode(): string {
    for (;;) {
      const code = drawCode();
      if (!this.#open.has(code) && !this.#loading.has(code)) {
        return code;
      }
    }
  }

  #keep(id: string, room: Room): Open {
    const open: Open = {
      id,
      room,
      seq: 0,
      visitors: new Set(),
      timer: undefined,
      unsaved: true,
      saving: null,
    };
    this.#open.set(room.code, open);
    return open;
  }

  #unload(open: Open): void {
    clearTimeout(open.timer);
    this.#open.delete(open.room.code);
  }

  async #find(code: string): Promise<Open | null> {
    const open = this.#open.get(code);
    if (open) {
      return open;
    }
    // Everyone comes back at once after a restart: the first one loads it for all.
    const loading =
      this.#loading.get(code) ??
      this.#load(code).finally(() => {
        this.#loading.delete(code);
      });
    this.#loading.set(code, loading);
    return loading;
  }

  async #load(code: string): Promise<Open | null> {
    const saved = await this.#options.rooms.load(code);
    if (!saved || this.#stopped) {
      return null;
    }
    const woken = wake(saved.state, { ...saved, standard: STANDARD }, this.#world());
    if (!woken) {
      this.#options.log.warn({ room: saved.id }, 'A saved room is not a room any more');
      return null;
    }
    const open = this.#keep(saved.id, woken.room);
    this.#schedule(open);
    this.#saveSoon(open);
    return open;
  }

  async #perform(
    open: Open,
    { device }: Visitor,
    id: string,
    request: Request,
  ): Promise<string | null> {
    if (request.kind !== 'sit') {
      return this.#commit(open, perform(open.room, device, id, request, this.#world()));
    }
    // Who they are is what this server knows of them, whatever the page says.
    const guest = await this.#options.devices.use(device, request.guest);
    return this.#commit(
      open,
      guest
        ? perform(open.room, device, id, { ...request, guest }, this.#world())
        : refuse(open.room, 'noSuchGuest'),
    );
  }

  /** What happened becomes what is: it's told, saved, and the next alarm set. Gives back the refusal, if it was one. */
  #commit(open: Open, { room, news, refused }: Outcome): string | null {
    if (this.#stopped) {
      return 'restarting';
    }
    if (room !== open.room || news.length > 0) {
      if (room.code !== open.room.code) {
        this.#open.delete(open.room.code);
        this.#open.set(room.code, open);
      }
      open.room = room;
      this.#tell(open, news);
      this.#schedule(open);
      this.#saveSoon(open);
    }
    return refused;
  }

  #tell(open: Open, news: readonly News[]): void {
    open.seq += 1;
    const now = this.#now();
    const byDevice = new Map<string, FromServer>();
    for (const visitor of open.visitors) {
      const { device } = visitor;
      if (!open.room.devices[device]) {
        open.visitors.delete(visitor);
        const removed = news.some((each) => each.kind === 'removed' && each.device === device);
        visitor.bye(removed ? 'removed' : 'left');
        continue;
      }
      let message = byDevice.get(device);
      if (!message) {
        message = {
          kind: 'room',
          epoch: Number(this.#options.epoch),
          seq: open.seq,
          view: viewFor(gameById, open.room, device, now),
          news: newsFor(gameById, open.room, device, news),
        };
        byDevice.set(device, message);
      }
      visitor.say(message);
    }
  }

  #schedule(open: Open): void {
    clearTimeout(open.timer);
    const at = wakeAt(gameById, open.room);
    if (at !== null) {
      open.timer = setTimeout(
        () => {
          const outcome = tick(open.room, this.#world());
          // A timer can go off a moment early.
          if (outcome.room === open.room) {
            this.#schedule(open);
          } else {
            this.#commit(open, outcome);
          }
        },
        Math.min(LONGEST_TIMER_MS, Math.max(0, at - this.#now())),
      );
    }
  }

  async #write(open: Open): Promise<void> {
    open.unsaved = false;
    const now = this.#now();
    const empty = emptySince(open.room) ?? now;
    const usedAt = Number.isFinite(empty) ? empty : now;
    try {
      if (!(await this.#options.rooms.save(open.id, open.room, { savedAt: now, usedAt }))) {
        this.#options.onReplaced();
      }
    } catch (error) {
      open.unsaved = true;
      throw error;
    }
  }

  /** One at a time: what changes while one is on its way goes in the next. */
  async #save(open: Open): Promise<void> {
    open.unsaved = true;
    open.saving ??= (async () => {
      while (open.unsaved) {
        try {
          await this.#write(open);
        } catch (error) {
          // The code is taken, by a room that isn't in memory: one in a million. It gets another.
          if (codeOf(error).code !== UNIQUE_VIOLATION) {
            throw error;
          }
          const { room } = open;
          this.#open.delete(room.code);
          open.room = { ...room, code: this.#freshCode() };
          this.#open.set(open.room.code, open);
          this.#tell(open, []);
        }
      }
    })().finally(() => {
      open.saving = null;
    });
    return open.saving;
  }

  /** Nobody waits for it, and while the database is away the match goes on. */
  #saveSoon(open: Open, wait = 500): void {
    if (open.saving) {
      open.unsaved = true;
      return;
    }
    this.#save(open).catch((error: unknown) => {
      this.#options.log.warn(codeOf(error), 'A room could not be saved: trying again');
      setTimeout(() => {
        if (!this.#stopped && this.#open.get(open.room.code) === open && open.unsaved) {
          this.#saveSoon(open, Math.min(wait * 2, 10_000));
        }
      }, wait);
    });
  }
}

/** What a page can do in a room it has come into. */
export type Entry =
  | { readonly refused: string }
  | {
      readonly refused: null;
      perform: (id: string, request: Request) => Promise<string | null>;
      leave: () => void;
    };
