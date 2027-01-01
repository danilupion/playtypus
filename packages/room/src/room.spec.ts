import type { DoodleView } from '@playtypus/games/doodle/doodle';
import type { IncognitoView } from '@playtypus/games/incognito/incognito';
import type { SubmarineView } from '@playtypus/games/submarine/submarine';
import type { ZasView } from '@playtypus/games/zas/zas';

import { openRandom, testSeed } from '@playtypus/engine/random';
import { gameById } from '@playtypus/games/games';
import { describe, expect, it } from 'vitest';

import type { Command } from './commands.js';
import type { World } from './happen.js';
import type { News, Outcome, Room } from './room.js';
import type { RoomView } from './view.js';

import { connect, disconnect, openRoom, perform, quit, tick, wakeAt } from './happen.js';
import { guestSchema, limits, reactions, roomSchema, themes, times } from './room.js';
import { listingOf, newsFor, viewFor } from './view.js';
import { wake } from './wake.js';

const SECOND = 1_000;
const MINUTE = 60 * SECOND;

/** A room and a clock that goes only where it's told. */
class Evening {
  room: Room;
  now = 0;
  news: readonly News[] = [];
  private messages = 0;

  constructor(host = 'ana-phone') {
    this.room = openRoom({ code: 'ABCD', name: [1, 2], device: host, game: 'mnemo' }, this.world);
    this.arrive(host);
  }

  get world(): World {
    return {
      games: gameById,
      now: this.now,
      seed: () => testSeed(this.now + 1),
      code: () => 'WXYZ',
    };
  }

  /** To this moment, waking the room whenever it asked to be. */
  until(moment: number): this {
    for (
      let wake = wakeAt(gameById, this.room);
      wake !== null && wake <= moment;
      wake = wakeAt(gameById, this.room)
    ) {
      this.now = Math.max(this.now, wake);
      this.take(tick(this.room, this.world));
    }
    this.now = moment;
    return this;
  }

  wait(time: number): this {
    return this.until(this.now + time);
  }

  arrive(device: string, tv = false): string | null {
    return this.take(connect(this.room, device, { tv }, this.world));
  }

  drop(device: string): string | null {
    return this.take(disconnect(this.room, device, this.world));
  }

  quit(device: string): string | null {
    return this.take(quit(this.room, device, this.world));
  }

  ask(device: string, command: Command, id = `m${(this.messages += 1)}`): string | null {
    return this.take(perform(this.room, device, id, command, this.world));
  }

  /** Each name on a device; their seats, in order. */
  sit(device: string, ...names: string[]): string[] {
    return names.map((name) => {
      expect(
        this.ask(device, { kind: 'sit', guest: { id: `guest-${name}`, name, avatar: 1 } }),
      ).toBeNull();
      return this.room.seats.at(-1)?.id ?? '';
    });
  }

  play(preset: string, game = 'mnemo'): this {
    const config = gameById(game)?.presets.find(({ id }) => id === preset)?.config;
    expect(this.ask(this.room.acting, { kind: 'settings', game, config })).toBeNull();
    expect(this.ask(this.room.acting, { kind: 'start' })).toBeNull();
    return this;
  }

  view(device = 'ana-phone'): RoomView {
    return viewFor(gameById, this.room, device, this.now);
  }

  get turn(): string | undefined {
    return this.view().match?.waiting[0];
  }

  /** Everybody who can play now: whoever is waited for, or all of them where there are no turns. */
  get movers(): readonly string[] {
    const { playing } = this.room;
    return playing && !playing.result
      ? [
          ...(this.view().match?.waiting ?? []),
          ...(gameById(playing.match.game)?.free(playing.match.state) ?? []),
        ]
      : [];
  }

  deviceOf(seat = this.turn): string {
    return this.room.seats.find(({ id }) => id === seat)?.device ?? '';
  }

  /** The game's own view. */
  get board(): unknown {
    return this.view().match?.view;
  }

  /** Whoever's turn it is turns over a card that's face down. */
  turnOver(): string | null {
    const { cards } = this.board as { cards: { face: string | null }[] };
    const card = cards.findIndex(({ face }) => face === null);
    return this.ask(this.deviceOf(), {
      kind: 'move',
      seat: this.turn ?? '',
      move: { kind: 'turnOver', card },
    });
  }

  /** The server stops, and another one starts after a while with what was saved. */
  restart(gone: number): this {
    const stoppedAt = this.now;
    this.now += gone;
    const saved: unknown = JSON.parse(JSON.stringify(this.room));
    const woken = wake(saved, { stoppedAt, startedAt: this.now, standard: 'mnemo' }, this.world);
    if (!woken) {
      throw new Error("It isn't a room");
    }
    this.take(woken);
    return this;
  }

  private take({ room, news, refused }: Outcome): string | null {
    this.room = room;
    this.news = news;
    return refused;
  }
}

/** Ana, who opened the room, Bruno and Carla, each on their own phone. */
const three = (): Evening => {
  const evening = new Evening();
  evening.arrive('bruno-phone');
  evening.arrive('carla-phone');
  evening.sit('ana-phone', 'Ana');
  evening.wait(SECOND).sit('bruno-phone', 'Bruno');
  evening.wait(SECOND).sit('carla-phone', 'Carla');
  return evening;
};

describe('Seats', () => {
  it('several on a phone, and nobody is told whose device is whose', () => {
    const evening = new Evening();
    evening.sit('ana-phone', 'Leo', 'Mia');
    evening.arrive('bruno-phone');
    evening.sit('bruno-phone', 'Bruno');
    const seats = evening
      .view('bruno-phone')
      .seats.map(({ name, mine, host, shares }) => [name, mine, host, shares]);
    expect(seats).toEqual([
      ['Leo', false, true, 1],
      ['Mia', false, true, 1],
      ['Bruno', true, false, null],
    ]);
    expect(JSON.stringify(evening.view('bruno-phone'))).not.toMatch(/phone|guest-/);
  });

  it('nobody has the same avatar as another', () => {
    const evening = new Evening();
    evening.sit('ana-phone', ...Array.from({ length: limits.seats }, (_, index) => `N${index}`));
    expect(new Set(evening.room.seats.map(({ avatar }) => avatar)).size).toBe(limits.seats);
    const guest = { id: 'one-more', name: 'Late', avatar: 1 };
    expect(evening.ask('ana-phone', { kind: 'sit', guest })).toBe('full');
  });

  it('are only for whoever holds them', () => {
    const evening = three().play('classic');
    const thief = evening.deviceOf() === 'ana-phone' ? 'bruno-phone' : 'ana-phone';
    const move = { kind: 'turnOver', card: 0 };
    expect(evening.ask(thief, { kind: 'move', seat: evening.turn ?? '', move })).toBe(
      'notYourSeat',
    );
    expect(evening.ask(thief, { kind: 'move', seat: 's99', move })).toBe('noSuchSeat');
    expect(evening.ask('nobody', { kind: 'start' })).toBe('notInTheRoom');
  });

  it('a TV has none', () => {
    const evening = three();
    evening.arrive('tv', true);
    expect(evening.view().tv).toBe(true);
    expect(evening.view().watching).toBe(0);
    const guest = { id: 'telly', name: 'Telly', avatar: 1 };
    expect(evening.ask('tv', { kind: 'sit', guest })).toBe('tvDoesNotPlay');
  });

  it('the same guest has one', () => {
    const evening = three();
    const guest = { id: 'guest-Ana', name: 'Ana', avatar: 1 };
    expect(evening.ask('ana-phone', { kind: 'sit', guest })).toBe('alreadyHere');
  });
});

describe('Starting', () => {
  it('says why it can not', () => {
    const evening = new Evening();
    evening.sit('ana-phone', 'Ana');
    expect(evening.view().notYet).toBe('tooFewPlayers');
    expect(evening.ask('ana-phone', { kind: 'start' })).toBe('tooFewPlayers');
    evening.sit('ana-phone', 'Leo');
    expect(evening.view().notYet).toBeNull();
    const knockout = {
      kind: 'settings',
      game: 'knockout',
      config: { hands: 'classic', meet: 'together' },
    } as const;
    expect(evening.ask('ana-phone', knockout)).toBeNull();
    expect(evening.view().notYet).toBe('oneDeviceEach');
    expect(evening.ask('ana-phone', { kind: 'start' })).toBe('oneDeviceEach');
  });

  it('too many for the board, until somebody sits out', () => {
    const evening = new Evening();
    const seats = evening.sit('ana-phone', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I');
    expect(evening.view().notYet).toBe('tooManyPlayers');
    expect(
      evening.ask('ana-phone', { kind: 'sitOut', seat: seats[4] ?? '', out: true }),
    ).toBeNull();
    evening.play('classic');
    expect(evening.view().match?.players.map(({ name }) => name)).toEqual([
      'A',
      'B',
      'C',
      'D',
      'F',
      'G',
      'H',
      'I',
    ]);
  });

  it('settings that can not be played are refused with the game’s reason', () => {
    const evening = three();
    const classic = evening.view().config as object;
    const set = (config: unknown): string | null =>
      evening.ask('ana-phone', { kind: 'settings', game: 'mnemo', config });
    expect(set({ ...classic, group: 4 })).toBe('cardsLeftOver');
    expect(set({ ...classic, rows: 1_000 })).toBe('tooManyCards');
    expect(set({ ...classic, deck: 'cars' })).toBe('badSettings');
    expect(set('nonsense')).toBe('badSettings');
    expect(evening.ask('ana-phone', { kind: 'settings', game: 'chess', config: {} })).toBe(
      'noSuchGame',
    );
    expect(evening.view().config).toEqual(classic);
  });

  it('whoever arrives in the middle watches, and plays the next one', () => {
    const evening = three().play('quick');
    evening.arrive('dora-phone');
    expect(evening.view('dora-phone').watching).toBe(1);
    evening.sit('dora-phone', 'Dora');
    expect(evening.view().match?.players).toHaveLength(3);
    expect(evening.ask('ana-phone', { kind: 'start' })).toBe('alreadyPlaying');
    evening.quit('bruno-phone');
    evening.quit('carla-phone');
    expect(evening.view().match?.result).toEqual([['s1'], ['s2', 's3']]);
    expect(evening.view().match?.players.map(({ name }) => name)).toEqual([
      'Ana',
      'Bruno',
      'Carla',
    ]);
    expect(evening.view().seats.map(({ name, wins }) => [name, wins])).toEqual([
      ['Ana', 1],
      ['Dora', 0],
    ]);
    evening.play('quick');
    expect(evening.view().match?.players.map(({ name }) => name)).toEqual(['Ana', 'Dora']);
  });
});

describe('When someone goes (ADR-0003, line by line)', () => {
  it('a reload does not show; five seconds do', () => {
    const evening = three();
    const away = (): (boolean | undefined)[] => evening.view().seats.map((seat) => seat.away);
    evening.drop('bruno-phone');
    evening.wait(4 * SECOND);
    expect(away()).toEqual([false, false, false]);
    evening.arrive('bruno-phone');
    evening.wait(MINUTE);
    expect(away()).toEqual([false, false, false]);
    evening.drop('bruno-phone');
    evening.wait(5 * SECOND);
    expect(away()).toEqual([false, true, false]);
  });

  it('their turn, with a clock: it runs out as it would for anyone', () => {
    const evening = three().play('quick');
    const [turn, from] = [evening.turn, evening.now];
    evening.drop(evening.deviceOf());
    evening.until(from + 10 * SECOND + times.grace - 1);
    expect(evening.turn).toBe(turn);
    evening.until(from + 10 * SECOND + times.grace);
    expect(evening.turn).not.toBe(turn);
  });

  it('their turn, without one: 45 seconds, with a countdown', () => {
    const evening = three().play('classic');
    const turn = evening.turn;
    evening.drop(evening.deviceOf());
    evening.wait(15 * SECOND);
    expect(evening.view().match?.skips).toEqual([{ seat: turn, inMs: 30 * SECOND }]);
    evening.wait(30 * SECOND - 1);
    expect(evening.turn).toBe(turn);
    evening.wait(1);
    expect(evening.turn).not.toBe(turn);
  });

  it('their turn, without one: the count starts when they go, however long they had been thinking', () => {
    const evening = three().play('classic');
    const { turn } = evening;
    evening.wait(2 * MINUTE);
    evening.drop(evening.deviceOf());
    evening.wait(45 * SECOND - 1);
    expect(evening.turn).toBe(turn);
    evening.wait(1);
    expect(evening.turn).not.toBe(turn);
  });

  it('their turn, without one: the count starts with the turn if they had already gone', () => {
    const evening = three().play('classic');
    const second =
      evening.room.seats[(evening.room.seats.findIndex(({ id }) => id === evening.turn) + 1) % 3];
    evening.drop(second?.device ?? '');
    evening.wait(5 * MINUTE);
    while (evening.turn !== second?.id) {
      if (evening.turn) {
        evening.turnOver();
      }
      evening.wait(2 * SECOND);
    }
    const [skip] = evening.view().match?.skips ?? [];
    expect(skip?.seat).toBe(second?.id);
    expect(skip?.inMs).toBeGreaterThan(40 * SECOND);
  });

  it('the host can skip whoever is away sooner', () => {
    const evening = three().play('classic');
    while (evening.deviceOf() === 'ana-phone') {
      evening.turnOver();
      evening.wait(2 * SECOND);
    }
    const seat = evening.turn ?? '';
    evening.drop(evening.deviceOf());
    evening.wait(SECOND);
    expect(evening.ask('ana-phone', { kind: 'skip', seat })).toBe('tooSoon');
    evening.wait(4 * SECOND);
    expect(evening.ask('ana-phone', { kind: 'skip', seat })).toBeNull();
    expect(evening.turn).not.toBe(seat);
    expect(evening.ask('ana-phone', { kind: 'skip', seat })).toBe('notTheirTurn');
  });

  it('two turns missed in a row: skipped at once, until they return', () => {
    const evening = three().play('classic');
    const gone = evening.turn ?? '';
    const device = evening.deviceOf();
    evening.drop(device);
    /** Everyone else plays until it's their turn; how long it lasts. */
    const theirTurn = (): number => {
      for (let step = 0; step < 500; step += 1) {
        if (evening.turn === gone) {
          const from = evening.now;
          while (evening.turn === gone) {
            evening.wait(SECOND);
          }
          return evening.now - from;
        }
        if (evening.turn) {
          evening.turnOver();
        }
        evening.wait(SECOND);
      }
      return 0;
    };
    expect(theirTurn()).toBe(45 * SECOND);
    expect(theirTurn()).toBeGreaterThan(40 * SECOND);
    expect(evening.room.playing?.missed[gone]).toBe(2);
    // From here on their turn never lasts long enough to be seen.
    expect(theirTurn()).toBe(0);
    evening.arrive(device);
    expect(evening.room.playing?.missed[gone]).toBe(0);
  });

  it('present, but not playing: nobody is forced; after 45 seconds the host can hurry them', () => {
    const evening = three().play('classic');
    while (evening.deviceOf() === 'ana-phone') {
      evening.turnOver();
      evening.wait(2 * SECOND);
    }
    const seat = evening.turn ?? '';
    const rest = 45 * SECOND - (evening.now - (evening.room.playing?.asked[seat] ?? 0));
    evening.wait(rest - 1);
    expect(evening.ask('ana-phone', { kind: 'nudge', seat })).toBe('tooSoon');
    expect(evening.ask('ana-phone', { kind: 'skip', seat })).toBe('tooSoon');
    evening.wait(10 * MINUTE);
    expect(evening.turn).toBe(seat);
    expect(evening.ask('ana-phone', { kind: 'nudge', seat })).toBeNull();
    expect(evening.news).toEqual([{ kind: 'nudge', seat }]);
    expect(evening.ask('ana-phone', { kind: 'skip', seat })).toBeNull();
    expect(evening.turn).not.toBe(seat);
    expect(evening.room.playing?.missed[seat] ?? 0).toBe(0);
  });

  it('simultaneous moves: in Knockout, not throwing loses the throw', () => {
    const evening = three().play('classic', 'knockout');
    evening.drop('carla-phone');
    for (const [device, seat] of [
      ['ana-phone', 's1'],
      ['bruno-phone', 's2'],
    ] as const) {
      expect(
        evening.ask(device, { kind: 'move', seat, move: { kind: 'throw', hand: 'rock' } }),
      ).toBeNull();
    }
    expect((evening.board as { out: unknown }).out).toEqual([]);
    evening.wait(10 * SECOND + times.grace);
    expect((evening.board as { out: unknown }).out).toEqual([['s3']]);
  });

  it('everyone at once: nobody is waited for, and whoever returns goes on', () => {
    const evening = three()
      .play('frenzy')
      .wait(5 * SECOND);
    evening.drop('bruno-phone');
    evening.wait(10 * MINUTE);
    expect(evening.view().match).toMatchObject({ waiting: [], skips: [], running: true });
    const [ana, bruno] = evening.room.seats;
    const turnOver = (device: string, seat = '', card = 0): string | null =>
      evening.ask(device, { kind: 'move', seat, move: { kind: 'turnOver', card } });
    expect(turnOver('ana-phone', ana?.id, 0)).toBeNull();
    evening.arrive('bruno-phone');
    expect(turnOver('bruno-phone', bruno?.id, 1)).toBeNull();
  });

  it('they leave, or are removed: the game goes on, or ends if too few are left', () => {
    const evening = three().play('classic');
    evening.quit('bruno-phone');
    expect(evening.view().match?.result).toBeNull();
    expect(evening.view().seats.map(({ name }) => name)).toEqual(['Ana', 'Carla']);
    expect(evening.ask('ana-phone', { kind: 'remove', seat: 's3' })).toBeNull();
    expect(evening.news.at(-1)).toEqual({ kind: 'removed', device: 'carla-phone' });
    expect(evening.view().match?.result).toEqual([['s1'], ['s2', 's3']]);
    expect(evening.arrive('carla-phone')).toBe('removed');
    expect(evening.arrive('bruno-phone')).toBeNull();
  });

  it('they never come back: the seat waits for the match to end, and in the lobby it is free after ten minutes', () => {
    const evening = three();
    evening.drop('carla-phone');
    evening.wait(10 * MINUTE - 1);
    expect(evening.view().seats).toHaveLength(3);
    evening.wait(1);
    expect(evening.view().seats).toHaveLength(2);

    const playing = three().play('classic');
    playing.drop('carla-phone');
    playing.wait(20 * MINUTE);
    expect(playing.view().seats).toHaveLength(3);
    expect(playing.ask('ana-phone', { kind: 'toLobby' })).toBeNull();
    expect(playing.wait(1).view().seats).toHaveLength(2);
  });

  it('another phone: they ask for the seat and the host gives it, or does not', () => {
    const evening = three().play('classic');
    evening.arrive('carla-tablet');
    const claim = { kind: 'claim', seat: 's3' } as const;
    expect(evening.ask('carla-tablet', claim)).toBe('theyAreHere');
    evening.drop('carla-phone');
    evening.wait(5 * SECOND);
    expect(evening.ask('carla-tablet', claim)).toBeNull();
    expect(evening.view('carla-tablet').asking).toBe('s3');
    expect(evening.view('bruno-phone').claims).toEqual([]);
    expect(evening.view('ana-phone').claims).toEqual(['s3']);
    expect(evening.ask('bruno-phone', { kind: 'answer', seat: 's3', give: true })).toBe(
      'onlyTheHost',
    );
    expect(evening.ask('ana-phone', { kind: 'answer', seat: 's3', give: false })).toBeNull();
    expect(evening.view('carla-tablet').asking).toBeNull();
    evening.ask('carla-tablet', claim);
    expect(evening.ask('ana-phone', { kind: 'answer', seat: 's3', give: true })).toBeNull();
    expect(evening.view('carla-tablet').seats.map(({ mine, away }) => [mine, away])[2]).toEqual([
      true,
      false,
    ]);
    evening.arrive('carla-phone');
    expect(evening.view('carla-phone').seats.some(({ mine }) => mine)).toBe(false);
  });

  it('another phone: nobody can take the seat of someone who has come back', () => {
    const evening = three();
    evening.arrive('thief');
    evening.drop('carla-phone');
    evening.wait(5 * SECOND);
    evening.ask('thief', { kind: 'claim', seat: 's3' });
    evening.arrive('carla-phone');
    expect(evening.view().claims).toEqual([]);
    expect(evening.ask('ana-phone', { kind: 'answer', seat: 's3', give: true })).toBe(
      'nobodyAsked',
    );
  });

  it('everyone is away: the match waits, its clock too, and goes on with the first one back', () => {
    const evening = three().play('quick');
    const turn = evening.turn;
    evening.arrive('watcher');
    for (const device of ['ana-phone', 'bruno-phone', 'carla-phone']) {
      evening.drop(device);
    }
    evening.wait(5 * SECOND);
    expect(evening.view().match).toMatchObject({ running: false, clock: 5 * SECOND });
    evening.wait(8 * MINUTE);
    expect(evening.turn).toBe(turn);
    expect(evening.view().match).toMatchObject({ running: false, clock: 5 * SECOND });
    evening.arrive('bruno-phone');
    evening.wait(5 * SECOND + times.grace - 1);
    expect(evening.turn).toBe(turn);
    evening.wait(1);
    expect(evening.turn).not.toBe(turn);
  });

  it('a shared phone is one device: if it goes, everyone on it is away', () => {
    const evening = new Evening();
    evening.sit('ana-phone', 'Ana');
    evening.arrive('kids-tablet');
    evening.sit('kids-tablet', 'Leo', 'Mia');
    evening.drop('kids-tablet');
    evening.wait(5 * SECOND);
    expect(evening.view().seats.map(({ away }) => away)).toEqual([false, true, true]);
  });
});

describe('The host', () => {
  it('after a minute, whoever has been there longest stands in, until they return', () => {
    const evening = three();
    evening.drop('ana-phone');
    evening.wait(MINUTE - 1);
    expect(evening.view('bruno-phone').hosting).toBe(false);
    evening.wait(1);
    expect(evening.view('bruno-phone').hosting).toBe(true);
    expect(evening.view('carla-phone').hosting).toBe(false);
    expect(evening.ask('bruno-phone', { kind: 'lock', locked: true })).toBeNull();
    expect(evening.ask('bruno-phone', { kind: 'remove', seat: 's1' })).toBe('theHost');
    evening.arrive('ana-phone');
    expect(evening.view('ana-phone').hosting).toBe(true);
    expect(evening.view('bruno-phone').hosting).toBe(false);
  });

  it('a stand-in who reloads is still the stand-in', () => {
    const evening = three();
    evening.drop('ana-phone');
    evening.wait(2 * MINUTE);
    evening.drop('bruno-phone');
    evening.wait(2 * SECOND);
    evening.arrive('bruno-phone');
    expect(evening.view('bruno-phone').hosting).toBe(true);
    evening.drop('bruno-phone');
    evening.wait(5 * SECOND);
    expect(evening.view('carla-phone').hosting).toBe(true);
  });

  it('after half an hour, or if they leave, it stays with the stand-in', () => {
    const late = three();
    late.drop('ana-phone');
    late.wait(30 * MINUTE);
    late.arrive('ana-phone');
    expect(late.view('ana-phone').hosting).toBe(false);
    expect(late.view('bruno-phone').hosting).toBe(true);

    const gone = three();
    gone.quit('ana-phone');
    expect(gone.view('bruno-phone').hosting).toBe(true);
    gone.arrive('ana-phone');
    gone.sit('ana-phone', 'Ana');
    expect(gone.view('ana-phone').hosting).toBe(false);
  });

  it('alone has the room’s switches', () => {
    const evening = three();
    for (const command of [
      { kind: 'theme', theme: 'pool' },
      { kind: 'list', listed: true },
      { kind: 'lock', locked: true },
    ] as const) {
      expect(evening.ask('bruno-phone', command)).toBe('onlyTheHost');
      expect(evening.ask('ana-phone', command)).toBeNull();
    }
    expect(evening.view()).toMatchObject({ theme: 'pool', listed: true, locked: true });
    expect(evening.arrive('stranger')).toBe('locked');
    evening.drop('carla-phone');
    expect(evening.arrive('carla-phone')).toBeNull();
  });
});

describe('A restart', () => {
  it('takes no time from anyone: the turn goes on from where it was, once they are back', () => {
    const evening = three().play('quick');
    const { turn } = evening;
    const [device, other] = [
      evening.deviceOf(),
      evening.deviceOf() === 'ana-phone' ? 'bruno-phone' : 'ana-phone',
    ];
    evening.wait(4 * SECOND).restart(12 * SECOND);
    expect(evening.view().match).toMatchObject({ running: false, clock: 4 * SECOND });
    evening.wait(SECOND).arrive(other);
    // Whoever plays isn't here yet: the clock waits for them.
    evening.wait(3 * SECOND);
    expect(evening.view().match).toMatchObject({ running: false, clock: 4 * SECOND });
    evening.arrive(device);
    expect(evening.view().match).toMatchObject({ running: true, clock: 4 * SECOND });
    evening.wait(6 * SECOND + times.grace - 1);
    expect(evening.turn).toBe(turn);
    evening.wait(1);
    expect(evening.turn).not.toBe(turn);
  });

  it('waits ten seconds for whoever is to play, and no longer', () => {
    const evening = three().play('quick');
    const other = evening.deviceOf() === 'ana-phone' ? 'bruno-phone' : 'ana-phone';
    evening.restart(12 * SECOND).arrive(other);
    evening.wait(10 * SECOND - 1);
    expect(evening.view().match?.running).toBe(false);
    evening.wait(1);
    expect(evening.view().match).toMatchObject({ running: true, clock: 0 });
  });

  it('everyone at once: begins again for all of them, ten seconds later if somebody isn’t back', () => {
    const move = { kind: 'turnOver', card: 0 };
    const restarted = (): [Evening, string] => {
      const evening = three()
        .play('frenzy')
        .wait(5 * SECOND);
      evening.restart(2 * SECOND).arrive('ana-phone');
      return [evening, evening.room.seats[0]?.id ?? ''];
    };
    const [evening, seat] = restarted();
    expect(evening.view().match?.running).toBe(false);
    // Nobody has the board to themselves.
    expect(evening.ask('ana-phone', { kind: 'move', seat, move })).toBe('tooLate');
    evening.arrive('bruno-phone');
    expect(evening.view().match?.running).toBe(false);
    evening.arrive('carla-phone');
    expect(evening.view().match?.running).toBe(true);
    expect(evening.ask('ana-phone', { kind: 'move', seat, move })).toBeNull();

    const [other] = restarted();
    expect(other.wait(9 * SECOND).view().match?.running).toBe(false);
    expect(other.wait(SECOND).view().match?.running).toBe(true);
  });

  it('waits for all of them between one card and the next too, when nobody can play', () => {
    const evening = three()
      .play('classic', 'zas')
      .wait(5 * SECOND);
    const seat = evening.room.seats[0]?.id ?? '';
    const { hands, middle, turn } = evening.board as ZasView;
    const picture = hands[seat]?.find((each) =>
      middle?.some((other) => other.picture === each.picture),
    )?.picture;
    const tap = { kind: 'move', seat, move: { kind: 'tap', picture, turn } } as const;
    expect(evening.ask('ana-phone', tap)).toBeNull();
    evening.restart(2 * SECOND).arrive('ana-phone');
    evening.wait(5 * SECOND);
    expect(evening.view().match?.running).toBe(false);
    expect((evening.board as ZasView).turn).toBe(1);
    evening.arrive('bruno-phone');
    evening.arrive('carla-phone');
    evening.wait(2 * SECOND);
    expect((evening.board as ZasView).turn).toBe(2);
  });

  it('takes nobody for away, nor the host for gone, because of the time it took', () => {
    const evening = three().play('classic');
    evening.drop('carla-phone');
    evening.wait(4 * SECOND).restart(5 * MINUTE);
    expect(evening.view().seats.map(({ away }) => away)).toEqual([false, false, false]);
    evening.arrive('bruno-phone');
    evening.wait(SECOND);
    expect(evening.view().seats.map(({ away }) => away)).toEqual([false, false, true]);
    evening.wait(58 * SECOND);
    expect(evening.view('bruno-phone').hosting).toBe(false);
    evening.wait(SECOND);
    expect(evening.view('bruno-phone').hosting).toBe(true);
  });

  it('a match of older rules can not go on, but the room does, and says so', () => {
    const evening = three().play('classic');
    const { playing } = evening.room;
    if (!playing) {
      throw new Error('Nobody is playing');
    }
    evening.room = {
      ...evening.room,
      config: { old: true },
      playing: { ...playing, match: { ...playing.match, version: 0 } },
    };
    evening.restart(SECOND).arrive('ana-phone');
    expect(evening.view()).toMatchObject({ match: null, notice: 'gameChanged', notYet: null });
    expect(evening.view().seats).toHaveLength(3);
    expect(evening.ask('ana-phone', { kind: 'start' })).toBeNull();
    expect(evening.view().notice).toBeNull();
  });

  it('what is not a room is not brought back', () => {
    const { world } = new Evening();
    expect(
      wake({ code: 'ABCD' }, { stoppedAt: 0, startedAt: 1, standard: 'mnemo' }, world),
    ).toBeNull();
  });
});

describe('Who they are', () => {
  it('a new name or avatar shows at once, in the match too, and nobody ends up with the same one', () => {
    const evening = three().play('classic');
    const seat = evening.view().seats[1]?.id ?? '';
    const change = { kind: 'dress', seat, name: 'Brunilda', avatar: 1 } as const;
    expect(evening.ask('bruno-phone', change)).toBeNull();
    const { seats, match } = evening.view();
    expect(seats[1]).toMatchObject({ name: 'Brunilda', avatar: 2 });
    expect(match?.players[1]).toMatchObject({ name: 'Brunilda', avatar: 2 });
    expect(evening.ask('ana-phone', change)).toBe('notYourSeat');
  });

  it('a name can have accents and emojis, and nothing that can not be seen', () => {
    const accepts = (name: string): boolean =>
      guestSchema.safeParse({ id: 'x', name, avatar: 1 }).success;
    expect(['Íñigo', 'Ana 🦆', '👩\u200D🚀', '李', '  Leo '].every(accepts)).toBe(true);
    expect(['', '   ', 'a\nb', '\u202Eana', 'a\u200Bb', 'x'.repeat(21)].some(accepts)).toBe(false);
  });
});

describe('Getting in and out', () => {
  it('a new code is the host’s to ask for', () => {
    const evening = three();
    expect(evening.ask('bruno-phone', { kind: 'newCode' })).toBe('onlyTheHost');
    expect(evening.ask('ana-phone', { kind: 'newCode' })).toBeNull();
    expect(evening.view().code).toBe('WXYZ');
  });

  it('has no game where people draw: strangers would see whatever it is', () => {
    const evening = three();
    evening.ask('ana-phone', {
      kind: 'settings',
      game: 'doodle',
      config: gameById('doodle')?.presets[0]?.config,
    });
    evening.ask('ana-phone', { kind: 'list', listed: true });
    expect(evening.view().notYet).toBe('amongFriends');
    expect(evening.ask('ana-phone', { kind: 'start' })).toBe('amongFriends');
    evening.ask('ana-phone', { kind: 'list', listed: false });
    expect(evening.ask('ana-phone', { kind: 'start' })).toBeNull();
    // Nor does it become one halfway.
    expect(evening.ask('ana-phone', { kind: 'list', listed: true })).toBe('amongFriends');
    expect(evening.view().listed).toBe(false);
  });

  it('is in the lobby while it is listed, open, and somebody is there', () => {
    const evening = three();
    expect(listingOf(evening.room)).toBeNull();
    evening.ask('ana-phone', { kind: 'list', listed: true });
    expect(listingOf(evening.room)).toMatchObject({ code: 'ABCD', playing: false, full: false });
    evening.ask('ana-phone', { kind: 'lock', locked: true });
    expect(listingOf(evening.room)).toBeNull();
    evening.ask('ana-phone', { kind: 'lock', locked: false });
    for (const device of ['ana-phone', 'bruno-phone', 'carla-phone']) {
      evening.drop(device);
    }
    expect(listingOf(evening.room)).toBeNull();
  });

  it('leaving takes everyone on the device', () => {
    const evening = three();
    evening.sit('ana-phone', 'Leo');
    expect(evening.ask('ana-phone', { kind: 'leave' })).toBeNull();
    expect(evening.view('bruno-phone').seats.map(({ name }) => name)).toEqual(['Bruno', 'Carla']);
    expect(evening.view('bruno-phone').hosting).toBe(true);
  });
});

describe('Connections', () => {
  it('two tabs are one device, there while either is', () => {
    const evening = three();
    evening.arrive('bruno-phone');
    evening.drop('bruno-phone');
    evening.wait(MINUTE);
    expect(evening.view().seats[1]?.away).toBe(false);
    evening.drop('bruno-phone');
    evening.wait(5 * SECOND);
    expect(evening.view().seats[1]?.away).toBe(true);
  });

  it('a message that comes twice does nothing twice, and gets the same answer', () => {
    const evening = three().play('classic');
    const command = {
      kind: 'move',
      seat: evening.turn ?? '',
      move: { kind: 'turnOver', card: 3 },
    } as const;
    const device = evening.deviceOf();
    expect(evening.ask(device, command, 'once')).toBeNull();
    const { room } = evening;
    expect(evening.ask(device, command, 'once')).toBeNull();
    expect(evening.room).toEqual(room);
    expect(evening.news).toEqual([]);
    expect(evening.ask(device, command, 'again')).toBe('notThatCard');
    expect(evening.ask(device, command, 'again')).toBe('notThatCard');
  });

  it('a move that comes too late is late, even if nobody woke the room', () => {
    const evening = three().play('quick');
    const [seat, device] = [evening.turn ?? '', evening.deviceOf()];
    evening.now += 10 * SECOND + times.grace;
    expect(evening.ask(device, { kind: 'move', seat, move: { kind: 'turnOver', card: 0 } })).toBe(
      'notYourTurn',
    );
    expect(evening.turn).not.toBe(seat);
  });
});

it(
  'Whatever happens, a room settles, can be saved, and tells nobody an id',
  { timeout: 60_000 },
  () => {
    const devices = ['phone-1', 'phone-2', 'phone-3', 'phone-4', 'phone-5'];
    const seen = new Set<string>();
    for (let seed = 0; seed < 240; seed += 1) {
      const random = openRandom(testSeed(seed));
      const evening = new Evening('phone-1');
      for (let step = 0; step < 200; step += 1) {
        const device = random.pick(devices);
        const seats = evening.room.seats;
        const seat = random.pick(['none', ...seats.map(({ id }) => id)]);
        const game = random.pick(['mnemo', 'knockout', 'zas', 'incognito', 'submarine', 'doodle']);
        const name = `guest-${random.int(1, 9)}`;
        const commands: readonly Command[] = [
          {
            kind: 'sit',
            guest: { id: name, name: `N${name.slice(-1)}`, avatar: random.int(1, limits.avatars) },
          },
          { kind: 'stand', seat },
          { kind: 'dress', seat, name: 'New', avatar: random.int(1, limits.avatars) },
          { kind: 'newCode' },
          { kind: 'sitOut', seat, out: random.int(0, 1) === 1 },
          { kind: 'react', seat, reaction: random.pick(reactions) },
          { kind: 'claim', seat },
          { kind: 'answer', seat, give: random.int(0, 1) === 1 },
          { kind: 'settings', game, config: random.pick(gameById(game)?.presets ?? []).config },
          { kind: 'start' },
          { kind: 'toLobby' },
          { kind: 'skip', seat },
          { kind: 'nudge', seat },
          { kind: 'remove', seat },
          { kind: 'theme', theme: random.pick(themes) },
        ];
        const { movers } = evening;
        const what = random.int(1, 20);
        let refused: string | null = null;
        if (what <= 3) {
          refused = evening.arrive(device, random.int(1, 9) === 1);
        } else if (what <= 5) {
          evening.drop(device);
        } else if (what === 6 && random.int(1, 5) === 1) {
          evening.quit(device);
        } else if (what === 6) {
          evening.restart(random.pick([0, 3 * SECOND, 2 * MINUTE]));
        } else if (what <= 12 && movers.length > 0) {
          const next = random.pick(movers);
          const { match } = evening.view(evening.deviceOf(next));
          const inZas = ({ hands, turn }: ZasView): object => ({
            kind: 'tap',
            picture: random.pick(hands[next] ?? []).picture,
            turn,
          });
          const inIncognito = ({ phase, order }: IncognitoView): object => {
            switch (phase.kind) {
              case 'clue':
                return phase.offer.length > 0
                  ? { kind: 'clue', picture: random.pick(phase.offer) }
                  : { kind: 'said' };
              case 'vote':
                return { kind: 'vote', for: random.pick([...order, null]) };
              case 'lastChance':
                return { kind: 'guess', picture: random.pick(phase.options) };
              default:
                return { kind: 'seen' };
            }
          };
          const inDoodle = ({
            phase,
            offer,
            options,
            strokes,
            artist,
            turn,
          }: DoodleView): object =>
            next !== artist
              ? { kind: 'guess', picture: random.pick(options), turn }
              : phase.kind === 'choosing'
                ? { kind: 'choose', picture: random.pick(offer) }
                : {
                    kind: 'ink',
                    stroke: (strokes.at(-1)?.id ?? 0) + 1,
                    colour: 0,
                    thick: false,
                    from: 0,
                    points: [1, 2, 3, 4],
                  };
          const inSubmarine = ({ panels }: SubmarineView): object => {
            const { picture, kind, at } = random.pick(panels[next] ?? []);
            return {
              kind: 'set',
              picture,
              to: kind === 'dial' ? (at % 4) + 1 : kind === 'lever' ? 1 - at : 0,
            };
          };
          const move =
            match?.game === 'mnemo'
              ? { kind: 'turnOver', card: random.int(0, 59) }
              : match?.game === 'zas'
                ? inZas(match.view as ZasView)
                : match?.game === 'incognito'
                  ? inIncognito(match.view as IncognitoView)
                  : match?.game === 'submarine'
                    ? inSubmarine(match.view as SubmarineView)
                    : match?.game === 'doodle'
                      ? inDoodle(match.view as DoodleView)
                      : { kind: 'throw', hand: random.pick(['rock', 'paper', 'scissors']) };
          refused = evening.ask(evening.deviceOf(next), { kind: 'move', seat: next, move });
        } else {
          const command = random.pick(commands);
          // Leaving, removing and stopping would end every match before it began.
          if (!['stand', 'remove', 'toLobby'].includes(command.kind) || random.int(1, 8) === 1) {
            refused = evening.ask(random.int(0, 1) === 1 ? evening.room.acting : device, command);
          }
        }
        seen.add(refused ?? 'done');

        for (const each of devices) {
          const told = JSON.stringify([
            evening.view(each),
            newsFor(gameById, evening.room, each, evening.news).filter(
              ({ kind }) => kind !== 'removed',
            ),
          ]);
          expect(told).not.toMatch(/phone-|guest-/);
        }
        evening.wait(random.pick([0, 100, SECOND, 3 * SECOND, 10 * SECOND, MINUTE, 12 * MINUTE]));
        const wake = wakeAt(gameById, evening.room);
        expect(wake === null || wake > evening.now).toBe(true);
        expect(roomSchema.parse(JSON.parse(JSON.stringify(evening.room)))).toEqual(evening.room);
        // Somebody who's there can always play on: nobody waits for ever.
        const { match } = evening.view();
        if (match && !match.result && match.running) {
          const someoneIsHere = evening.movers.some(
            (id) => evening.view().seats.find((one) => one.id === id)?.away === false,
          );
          expect(someoneIsHere || wake !== null).toBe(true);
        }
      }
    }
    // It has been everywhere, more or less.
    expect([...seen]).toEqual(
      expect.arrayContaining([
        'done',
        'removed',
        'onlyTheHost',
        'tooSoon',
        'theyAreHere',
        'notThatCard',
        'tooLate',
        'alreadyPlaying',
      ]),
    );
  },
);
