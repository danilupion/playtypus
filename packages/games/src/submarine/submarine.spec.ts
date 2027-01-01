import type { Moment, SeatId } from '@playtypus/engine/game';

import { isRefusal } from '@playtypus/engine/game';
import { openRandom, testSeed } from '@playtypus/engine/random';
import { clues } from '@playtypus/pictures/clues';
import { describe, expect, it } from 'vitest';

import { limits, submarineConfig, type SubmarineConfig, submarinePresets } from './config.js';
import {
  type Control,
  fullAt,
  JAM_MS,
  NUMBERS,
  PUMPED,
  READY_MS,
  submarine,
  type SubmarineMove,
  type SubmarineState,
} from './submarine.js';

const random = openRandom(testSeed(3));
const at = (now: number): Moment => ({ now, random });
const [{ config: crew } = { config: {} as SubmarineConfig }] = submarinePresets;

/** A match with everyone's first order. */
const begun = (seats: readonly SeatId[] = ['a', 'b', 'c'], change: Partial<SubmarineConfig> = {}) =>
  submarine.timeout(submarine.setup({ ...crew, ...change }, seats, at(0)).state, at(READY_MS))
    .state;

const ownerOf = ({ panels }: SubmarineState, picture: string): SeatId =>
  Object.keys(panels).find((id) => panels[id]?.some((each) => each.picture === picture)) ?? '';
const move = (state: SubmarineState, seat: SeatId, what: SubmarineMove, now = READY_MS) => {
  const told = submarine.play(state, seat, what, at(now));
  if (isRefusal(told)) {
    throw new Error(told.refused);
  }
  return told;
};
const refusal = (state: SubmarineState, seat: SeatId, what: SubmarineMove) => {
  const told = submarine.play(state, seat, what, at(READY_MS));
  return isRefusal(told) ? told.refused : null;
};
/** What this one is shouting, done by whoever has it. */
const obey = (state: SubmarineState, reader: SeatId, now = READY_MS) => {
  const { picture, to } = state.orders[reader] ?? { picture: '', to: 0 };
  return move(state, ownerOf(state, picture), { kind: 'set', picture, to }, now);
};
/** Something of theirs that nobody is asking for, somewhere else from where it is. */
const unasked = ({ panels, orders }: SubmarineState, seat: SeatId): SubmarineMove => {
  const asked = Object.values(orders).map(({ picture }) => picture);
  const [{ picture, kind, at: now }] = (panels[seat] ?? []).filter(
    (each) => !asked.includes(each.picture),
  ) as [Control];
  const to = kind === 'button' ? 0 : kind === 'lever' ? 1 - now : (now % NUMBERS.length) + 1;
  return { kind: 'set', picture, to };
};
/** The next thing that time does. */
const wait = (state: SubmarineState) => {
  const until = submarine.deadline(state) ?? 0;
  return { now: until, ...submarine.timeout(state, at(until)) };
};
/** Nobody does anything until this many more orders have run out. */
const leak = (state: SubmarineState, times: number): SubmarineState => {
  let next = state;
  while (next.leaks < state.leaks + times && next.phase.kind !== 'over') {
    next = wait(next).state;
  }
  return next;
};

describe('The controls', () => {
  it('are enough for the biggest crew with the biggest panels, each with its own name', () => {
    const controls = Math.max(3, 4, 6);
    expect(clues.length).toBeGreaterThanOrEqual(limits.players.max * controls);
    const seats = Array.from({ length: limits.players.max }, (_, index) => `s${index}`);
    const names = Object.values(begun(seats, { controls: 6 }).panels)
      .flat()
      .map(({ picture }) => picture);
    expect(names).toHaveLength(48);
    expect(new Set(names).size).toBe(48);
  });

  it('have numbers only if they’ve been chosen', () => {
    const kinds = Array.from({ length: 20 }, () =>
      Object.values(begun(['a', 'b'], { dials: false }).panels).flat(),
    ).flat();
    expect(new Set(kinds.map(({ kind }) => kind))).toEqual(new Set(['button', 'lever']));
  });

  it('are others at each depth', () => {
    let state = begun(['a', 'b']);
    const before = state.panels;
    while (state.phase.kind === 'working') {
      ({ state } = obey(state, 'a'));
    }
    expect(state).toMatchObject({ depth: 2, done: 0, orders: {}, phase: { kind: 'ready' } });
    expect(state.panels).not.toEqual(before);
  });
});

describe('The orders', () => {
  it('are always for somebody else, for what it isn’t yet, and never two for the same', () => {
    let state = begun(['a', 'b', 'c', 'd']);
    for (let step = 0; step < 60 && state.phase.kind !== 'over'; step += 1) {
      const orders = Object.entries(state.orders);
      expect(new Set(orders.map(([, { picture }]) => picture)).size).toBe(orders.length);
      for (const [reader, { picture, kind, to }] of orders) {
        const owner = ownerOf(state, picture);
        expect(owner).not.toBe(reader);
        const asked = state.panels[owner]?.find((each) => each.picture === picture);
        expect(asked?.kind).toBe(kind);
        expect(kind === 'button' || asked?.at !== to).toBe(true);
      }
      state =
        state.phase.kind === 'ready'
          ? wait(state).state
          : obey(state, random.pick(state.seats)).state;
    }
  });

  it('aren’t twice in a row for the same', () => {
    let state = begun(['a', 'b']);
    for (let step = 0; step < 60 && state.phase.kind !== 'over'; step += 1) {
      const before = state.orders.a?.picture;
      ({ state } = state.phase.kind === 'ready' ? wait(state) : obey(state, 'a'));
      expect(state.orders.a?.picture === undefined || state.orders.a.picture !== before).toBe(true);
    }
  });

  it('once obeyed, count, and whoever shouted has another', () => {
    const state = begun();
    const { picture, to } = state.orders.a ?? { picture: '', to: 0 };
    const owner = ownerOf(state, picture);
    const { state: after, events } = obey(state, 'a');
    expect(events).toEqual([{ kind: 'done', by: owner, for: 'a' }]);
    expect(after).toMatchObject({ done: 1, obeyed: 1, water: 0 });
    expect(after.panels[owner]?.find((each) => each.picture === picture)?.at).toBe(to);
    expect(after.orders.a).toBeDefined();
    expect(after.orders.b).toEqual(state.orders.b);
  });

  it('that nobody obeys let water in, and there’s another', () => {
    const state = begun();
    const { state: after, events } = wait(state);
    expect(after).toMatchObject({ water: 1, leaks: 1, done: 0 });
    expect(events).toEqual([expect.objectContaining({ kind: 'leak' })]);
    expect(Object.keys(after.orders).toSorted((a, b) => a.localeCompare(b))).toEqual([
      'a',
      'b',
      'c',
    ]);
  });

  it('give more time to more people, and less the deeper they are', () => {
    const shortest = ({ orders }: SubmarineState): number =>
      Math.min(...Object.values(orders).map(({ since, until }) => until - since));
    const two = begun(['a', 'b']);
    const eight = begun(Array.from({ length: 8 }, (_, index) => `s${index}`));
    expect(shortest(eight)).toBeGreaterThan(shortest(two) + 5000);
    const deep = submarine.timeout(
      { ...two, depth: 5, phase: { kind: 'ready', until: READY_MS } },
      at(READY_MS),
    ).state;
    expect(shortest(deep)).toBeLessThan(shortest(two));
  });
});

describe('Touching what nobody asked for', () => {
  it('leaves it where it was, and their panel stuck for a moment', () => {
    const state = begun();
    const wrong = unasked(state, 'a');
    const { state: after, events } = move(state, 'a', wrong);
    expect(events).toEqual([{ kind: 'jammed', seat: 'a' }]);
    expect(after.panels).toEqual(state.panels);
    expect(submarine.free(after)).toEqual(['b', 'c']);
    expect(refusal(after, 'a', wrong)).toBe('tooLate');
    const { now, state: later } = wait(after);
    expect(now).toBe(READY_MS + JAM_MS);
    expect(submarine.free(later)).toContain('a');
    expect(later.water).toBe(0);
  });

  it('is forgiven if it was asked for a moment ago', () => {
    const state = begun();
    const order = state.orders.a ?? { picture: '', to: 0, until: 0 };
    const owner = ownerOf(state, order.picture);
    const late = submarine.timeout(state, at(order.until)).state;
    const isAskedAgain = Object.values(late.orders).some(
      ({ picture }) => picture === order.picture,
    );
    expect(isAskedAgain).toBe(false);
    const { state: after, events } = move(
      late,
      owner,
      { kind: 'set', picture: order.picture, to: order.to },
      order.until + 200,
    );
    expect(events).toEqual([]);
    expect(after.jammed).toEqual([]);
    expect(after.done).toBe(0);
  });

  it('can’t be done to what isn’t theirs, nor where it can’t go', () => {
    const state = begun();
    const [{ picture }] = state.panels.b as [Control];
    expect(refusal(state, 'a', { kind: 'set', picture, to: 1 })).toBe('tooLate');
    const [mine] = state.panels.a as [Control];
    expect(refusal(state, 'a', { kind: 'set', picture: mine.picture, to: 9 })).toBe('notAMove');
  });
});

describe('The ending', () => {
  it('is everyone’s, once they’re at the bottom', () => {
    let state = begun(['a', 'b'], { depths: 3 });
    let depths = 1;
    while (state.phase.kind !== 'over') {
      if (state.phase.kind === 'ready') {
        ({ state } = wait(state));
        depths += 1;
      } else {
        ({ state } = obey(state, 'b'));
      }
    }
    expect(depths).toBe(3);
    expect(state.phase).toEqual({ kind: 'over', won: true });
    expect(submarine.result(state)).toEqual([['a', 'b']]);
  });

  it('is nobody’s if the water gets to the top', () => {
    const state = leak(begun(['a', 'b']), 99);
    expect(state.water).toBe(fullAt(2));
    expect(state.phase).toEqual({ kind: 'over', won: false });
    // An empty first place: nobody has won.
    expect(submarine.result(state)).toEqual([[], ['a', 'b']]);
  });

  it('comes later if they go deeper: some of the water goes out', () => {
    let state = leak(begun(['a', 'b']), 3);
    expect(state.water).toBe(3);
    while (state.depth === 1) {
      ({ state } = obey(state, 'a'));
    }
    expect(state.water).toBe(3 - PUMPED);
    expect(state.leaks).toBe(3);
  });
});

describe('Whoever isn’t there', () => {
  /** Every second and a half the rest do something, but this one neither shouts nor touches anything. */
  const alone = (state: SubmarineState, away: SeatId): SubmarineState => {
    let next = state;
    let now = READY_MS;
    while (!next.asleep.includes(away) && next.phase.kind !== 'over') {
      const until = submarine.deadline(next) ?? 0;
      now = Math.min(now + 1500, until);
      const reader = Object.keys(next.orders).find(
        (id) => id !== away && ownerOf(next, next.orders[id]?.picture ?? '') !== away,
      );
      if (now === until) {
        next = submarine.timeout(next, at(now)).state;
      } else if (reader !== undefined) {
        next = obey(next, reader, now).state;
      }
    }
    return next;
  };

  it('is left alone after a few orders, and nobody shouts at them', () => {
    const asleep = alone(begun(['a', 'b', 'c', 'd'], { pace: 'calm' }), 'd');
    expect(asleep.asleep).toContain('d');
    expect(asleep.orders.d).toBeUndefined();
    const owners = Object.values(asleep.orders).map(({ picture }) => ownerOf(asleep, picture));
    expect(owners).not.toContain('d');
  });

  it('is back as soon as they touch something', () => {
    const asleep: SubmarineState = { ...begun(), asleep: ['c'] };
    const { state, events } = move(asleep, 'c', { kind: 'here' });
    expect(events).toEqual([{ kind: 'awake', seat: 'c' }]);
    expect(state.asleep).toEqual([]);
    expect(state.orders.c).toBeDefined();
  });

  it('doesn’t leave fewer than two to play', () => {
    const state = leak(begun(['a', 'b', 'c']), 6);
    expect(state.asleep.length).toBeLessThanOrEqual(1);
  });

  it('if they leave, takes their controls along, and the rest go on', () => {
    const state = begun(['a', 'b', 'c']);
    const { state: after, events } = submarine.leave(state, 'c', at(READY_MS));
    expect(events).toEqual([{ kind: 'left', seat: 'c' }]);
    expect(Object.keys(after.panels)).toEqual(['a', 'b']);
    for (const reader of ['a', 'b']) {
      expect(ownerOf(after, after.orders[reader]?.picture ?? '')).not.toBe('');
    }
    const last = submarine.leave(after, 'b', at(READY_MS)).state;
    expect(last.phase).toEqual({ kind: 'over', won: null });
    expect(submarine.result(last)).toEqual([[], ['a'], ['c', 'b']]);
  });
});

describe('What each sees', () => {
  it('is their own panel and their own order, and not whose it is', () => {
    const state = begun();
    const view = submarine.view(state, { seats: ['a'] });
    expect(view.panels).toEqual({ a: state.panels.a });
    expect(view.orders).toEqual({ a: state.orders.a });
    const told = JSON.stringify(submarine.view(state, { seats: [] }));
    for (const { picture } of Object.values(state.panels).flat()) {
      expect(told).not.toContain(`"${picture}"`);
    }
  });
});

it('has quick choices that are possible', () => {
  for (const { config } of submarinePresets) {
    expect(submarineConfig.parse(config)).toEqual(config);
  }
});
