import type { Bye, FromBrowser, FromServer } from '@playtypus/protocol/live';
import type { Request } from '@playtypus/room/commands';
import type { News } from '@playtypus/room/room';
import type { RoomView } from '@playtypus/room/view';

import { beats, PROTOCOL } from '@playtypus/protocol/live';

export interface Ears {
  readonly opened: () => void;
  readonly heard: (text: string) => void;
  readonly closed: () => void;
}
/** The part of a WebSocket that's used, so that tests can stand in for it. */
export interface Socket {
  send: (text: string) => void;
  /** After this, it says nothing more. */
  close: () => void;
}

export interface Outside {
  readonly open: (ears: Ears) => Socket;
  /** Makes sure this device has its cookie: without one, the server doesn't let it in. */
  readonly introduce: () => Promise<void>;
  readonly now: () => number;
  readonly random: () => number;
}

export interface Seen {
  readonly view: RoomView | null;
  /** When it arrived, for counting from the match's clock. */
  readonly at: number;
  /** What happened since the last one, if none was missed; `turn` tells one lot from the next. */
  readonly news: readonly News[];
  readonly turn: number;
  /** It's been a while without the server: what's on screen may be old. */
  readonly lost: boolean;
  readonly bye: Bye | null;
}

/** Before each try, once the first one fails: with luck it was nothing. */
const WAITS = [0, 500, 1_000, 2_000, 4_000, 8_000];
const SAY_SO_AFTER = 1_000;
/** With so many tries that don't even open, it may be the cookie. */
const INTRODUCE_AGAIN = 2;

/**
 * The connection with a room, which is lost and found as many times as it takes (ADR-0004 §3). What was asked for and
 * not answered is asked again: the room knows what it has already done.
 */
export class Live {
  #seen: Seen = { view: null, at: 0, news: [], turn: 0, lost: false, bye: null };
  readonly #listeners = new Set<() => void>();
  #code: string;
  readonly #tv: boolean;
  readonly #outside: Outside;

  #socket: Socket | null = null;
  #isOpen = false;
  #isStopped = true;
  #tries = 0;
  #last: { epoch: number; seq: number } | null = null;
  #ids = 0;
  readonly #page: string;
  readonly #pending = new Map<
    string,
    { what: Request; settle: (refused: string | null) => void }
  >();

  #retrying: ReturnType<typeof setTimeout> | undefined;
  #silence: ReturnType<typeof setTimeout> | undefined;
  #telling: ReturnType<typeof setTimeout> | undefined;

  constructor(code: string, { tv = false }: { tv?: boolean }, outside: Outside) {
    this.#code = code;
    this.#tv = tv;
    this.#outside = outside;
    this.#page = Math.floor(outside.random() * 2 ** 40).toString(36);
  }

  get seen(): Seen {
    return this.#seen;
  }

  subscribe(listener: () => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  start(): void {
    if (this.#isStopped) {
      this.#isStopped = false;
      this.#tries = 0;
      this.#show({ bye: null });
      void this.#connect();
    }
  }

  stop(): void {
    this.#isStopped = true;
    this.#hangUp();
    clearTimeout(this.#retrying);
    clearTimeout(this.#telling);
    this.#telling = undefined;
  }

  /** The room has another code: that's the one to come back with. */
  moved(code: string): void {
    this.#code = code;
  }

  /** The page is looked at again, or the network changed: is anyone there? */
  check(): void {
    if (this.#isStopped) {
      return;
    }
    if (this.#isOpen) {
      this.#ask();
    } else if (!this.#socket) {
      this.#tries = 0;
      clearTimeout(this.#retrying);
      void this.#connect();
    }
  }

  /** Asks for something. Gives back the reason if it's refused, and null when it's done. */
  async do(what: Request): Promise<string | null> {
    this.#ids += 1;
    const id = `${this.#page}-${this.#ids}`;
    return new Promise((settle) => {
      this.#pending.set(id, { what, settle });
      if (this.#isOpen) {
        this.#say({ kind: 'do', id, what });
      }
    });
  }

  #show(change: Partial<Seen>): void {
    this.#seen = { ...this.#seen, ...change };
    for (const listener of this.#listeners) {
      listener();
    }
  }

  #say(message: FromBrowser): void {
    this.#socket?.send(JSON.stringify(message));
  }

  async #connect(): Promise<void> {
    if (this.#tries >= INTRODUCE_AGAIN) {
      await this.#outside.introduce().catch(() => undefined);
    }
    // Something else may have happened meanwhile.
    if (this.#isStopped || this.#socket) {
      return;
    }
    this.#socket = this.#outside.open({
      opened: () => {
        this.#isOpen = true;
        this.#say({ kind: 'join', protocol: PROTOCOL, code: this.#code, tv: this.#tv });
        for (const [id, { what }] of this.#pending) {
          this.#say({ kind: 'do', id, what });
        }
        this.#listen();
      },
      heard: (text) => {
        this.#listen();
        this.#hear(JSON.parse(text) as FromServer);
      },
      closed: () => {
        this.#lose();
      },
    });
    // One that neither opens nor fails is a failure too.
    this.#silence = setTimeout(() => {
      this.#lose();
    }, beats.silence / 2);
  }

  #hear(message: FromServer): void {
    switch (message.kind) {
      case 'room': {
        const { epoch, seq, view, news } = message;
        const isNext = this.#last?.epoch === epoch && this.#last.seq + 1 === seq;
        this.#last = { epoch, seq };
        this.#tries = 0;
        clearTimeout(this.#telling);
        this.#telling = undefined;
        this.#show({
          view,
          at: this.#outside.now(),
          news: isNext ? news : [],
          turn: this.#seen.turn + 1,
          lost: false,
        });
        return;
      }
      case 'done': {
        const asked = this.#pending.get(message.id);
        this.#pending.delete(message.id);
        asked?.settle(message.refused);
        return;
      }
      case 'bye':
        if (message.why === 'restarting') {
          this.#lose();
        } else {
          this.stop();
          this.#show({ bye: message.why });
          for (const { settle } of this.#pending.values()) {
            settle(message.why);
          }
          this.#pending.clear();
        }
        return;
      case 'pong':
        // Hearing anything was all it was for.
        return;
    }
  }

  /** Waits for the next thing the server says; with nothing for long enough, asks. */
  #listen(): void {
    clearTimeout(this.#silence);
    this.#silence = setTimeout(() => {
      this.#ask();
    }, beats.silence);
  }

  #ask(): void {
    this.#say({ kind: 'ping' });
    clearTimeout(this.#silence);
    this.#silence = setTimeout(() => {
      this.#lose();
    }, beats.answer);
  }

  #hangUp(): void {
    clearTimeout(this.#silence);
    this.#socket?.close();
    this.#socket = null;
    this.#isOpen = false;
  }

  #lose(): void {
    this.#hangUp();
    this.#telling ??= setTimeout(() => {
      this.#show({ lost: true });
    }, SAY_SO_AFTER);
    const wait = WAITS[Math.min(this.#tries, WAITS.length - 1)] ?? 0;
    this.#tries += 1;
    clearTimeout(this.#retrying);
    // Everyone loses the same server at the same time: they don't all come back at the same moment.
    this.#retrying = setTimeout(
      () => {
        void this.#connect();
      },
      wait * (0.75 + this.#outside.random() / 2),
    );
  }
}
