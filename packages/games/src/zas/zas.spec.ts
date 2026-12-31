import type { Moment, SeatId } from '@playtypus/engine/game';

import { isRefusal } from '@playtypus/engine/game';
import { openRandom, testSeed } from '@playtypus/engine/random';
import { describe, expect, it } from 'vitest';

import { cardsOf, picturesOn, sizes, zasConfig, type ZasConfig, zasPresets } from './config.js';
import { READY_MS, STOP_MS, WON_MS, zas, type ZasState } from './zas.js';

const random = openRandom(testSeed(1));
const at = (now: number): Moment => ({ now, random });
const [{ config: classic } = { config: {} as ZasConfig }] = zasPresets;

/** A match with the first card in the middle. */
const begun = (seats: readonly SeatId[] = ['a', 'b', 'c'], change: Partial<ZasConfig> = {}) =>
  zas.timeout(zas.setup({ ...classic, ...change }, seats, at(0)).state, at(READY_MS)).state;

const picturesOf = (state: ZasState, seat: SeatId | null): string[] =>
  ((seat === null ? state.middle : state.hands[seat])?.stickers ?? []).map(
    ({ picture }) => picture,
  );
const shared = (state: ZasState, seat: SeatId): string[] =>
  picturesOf(state, seat).filter((picture) => picturesOf(state, null).includes(picture));
const right = (state: ZasState, seat: SeatId): string => shared(state, seat)[0] ?? '';
const wrong = (state: ZasState, seat: SeatId): string =>
  picturesOf(state, seat).find((picture) => !shared(state, seat).includes(picture)) ?? '';

const tap = (state: ZasState, seat: SeatId, picture: string, now = READY_MS) => {
  const told = zas.play(state, seat, { kind: 'tap', picture, turn: state.turn }, at(now));
  if (isRefusal(told)) {
    throw new Error(told.refused);
  }
  return told;
};
const refusal = (state: ZasState, seat: SeatId, picture: string, turn = state.turn) => {
  const told = zas.play(state, seat, { kind: 'tap', picture, turn }, at(READY_MS));
  return isRefusal(told) ? told.refused : null;
};

describe('The cards', () => {
  it.each(sizes)('any two have one picture in common, and only one: with %i', (size) => {
    const cards = Array.from({ length: cardsOf(size) }, (_, card) => picturesOn(size, card));
    for (const [index, card] of cards.entries()) {
      expect(new Set(card).size).toBe(size);
      for (const other of cards.slice(index + 1)) {
        expect(card.filter((picture) => other.includes(picture))).toHaveLength(1);
      }
    }
    // And every picture is on as many.
    const times = cards.flat().map((picture) => cards.filter((card) => card.includes(picture)));
    expect(new Set(times.map(({ length }) => length))).toEqual(new Set([size]));
  });

  it('are enough for eight, however few there are', () => {
    for (const size of sizes) {
      // One each, and the others that have the picture that was just found.
      expect(cardsOf(size)).toBeGreaterThan(8 + size - 1);
    }
  });

  it('need a deck with so many pictures', () => {
    const reasons = (change: Partial<ZasConfig>): string[] =>
      zasConfig.safeParse({ ...classic, ...change }).error?.issues.map(({ message }) => message) ??
      [];
    expect(reasons({ pictures: 6 })).toEqual([]);
    expect(reasons({ pictures: 8 })).toEqual(['deckTooSmall']);
    expect(reasons({ pictures: 8, deck: 'everything' })).toEqual([]);
  });

  it('are neat, or big and small and leaning', () => {
    const looks = (look: ZasConfig['look']) =>
      Object.values(begun(['a', 'b', 'c'], { look }).hands).flatMap(({ stickers }) => stickers);
    expect(looks('neat').every(({ size, turn }) => size === 100 && turn === 0)).toBe(true);
    expect(new Set(looks('messy').map(({ size }) => size)).size).toBeGreaterThan(5);
    expect(looks('messy').some(({ turn }) => turn < 0)).toBe(true);
  });
});

describe('A match', () => {
  it('begins with everyone looking at their own card, and nothing in the middle', () => {
    const { state } = zas.setup(classic, ['a', 'b'], at(0));
    expect(zas.view(state, { seats: ['a'] })).toMatchObject({ middle: null, turn: 0 });
    expect(zas.free(state)).toEqual([]);
    expect(refusal(state, 'a', picturesOf(state, 'a')[0] ?? '')).toBe('tooLate');
    const { state: next, events } = zas.timeout(state, at(READY_MS));
    expect(events).toEqual([{ kind: 'dealt', turn: 1 }]);
    expect(zas.free(next)).toEqual(['a', 'b']);
    // Nobody is waited for: it can stay like this for as long as they take.
    expect(zas.waiting(next)).toEqual([]);
    expect(zas.deadline(next)).toBeNull();
  });

  it('everyone has one picture in common with the middle', () => {
    const state = begun(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'], { pictures: 4 });
    for (const seat of state.seats) {
      expect(shared(state, seat)).toHaveLength(1);
    }
  });

  it('gives the middle to whoever sees it first, and it becomes their card', () => {
    const state = begun();
    const picture = right(state, 'b');
    const won = tap(state, 'b', picture);
    expect(won.events).toEqual([{ kind: 'won', seat: 'b', picture }]);
    expect(won.state.won).toEqual({ a: 0, b: 1, c: 0 });
    // Meanwhile, nobody can do anything, and whoever was about to isn't told off.
    expect(zas.free(won.state)).toEqual([]);
    expect(refusal(won.state, 'a', right(state, 'a'))).toBe('tooLate');

    const { state: next } = zas.timeout(won.state, at(READY_MS + WON_MS));
    expect(next.hands['b']).toEqual(state.middle);
    expect(next.hands['a']).toEqual(state.hands['a']);
    expect(next.turn).toBe(2);
    // A tap for the card before doesn't count for this one.
    expect(refusal(next, 'a', right(state, 'a'), 1)).toBe('tooLate');
  });

  it('never has the picture that was just found', () => {
    let state = begun(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'], { pictures: 4, cards: 40 });
    for (let turn = 1; turn < 40; turn += 1) {
      const picture = right(state, 'a');
      state = zas.timeout(tap(state, 'a', picture).state, at(0)).state;
      expect(picturesOf(state, null)).not.toContain(picture);
    }
  });

  it('stops whoever taps a wrong one, and only them, for two seconds', () => {
    const state = begun();
    const missed = tap(state, 'a', wrong(state, 'a'), 5_000);
    expect(missed.events).toEqual([{ kind: 'missed', seat: 'a', picture: wrong(state, 'a') }]);
    expect(zas.free(missed.state)).toEqual(['b', 'c']);
    expect(refusal(missed.state, 'a', right(state, 'a'))).toBe('tooLate');
    expect(zas.deadline(missed.state)).toBe(5_000 + STOP_MS);

    const both = tap(missed.state, 'b', wrong(state, 'b'), 5_500);
    const later = zas.timeout(both.state, at(5_000 + STOP_MS));
    expect(zas.free(later.state)).toEqual(['a', 'c']);
    // Another card begins anew for everybody.
    const next = zas.timeout(tap(later.state, 'c', right(state, 'c')).state, at(9_000)).state;
    expect(zas.free(next)).toEqual(['a', 'b', 'c']);
  });

  it('refuses a picture that is not on your card', () => {
    const state = begun();
    const theirs = picturesOf(state, null).find((each) => !picturesOf(state, 'a').includes(each));
    expect(refusal(state, 'a', theirs ?? '')).toBe('notAMove');
  });

  it('ends when so many have been won, and shows the last', () => {
    let state = begun(['a', 'b', 'c'], { cards: 5 });
    for (const seat of ['a', 'b', 'a', 'c']) {
      state = zas.timeout(tap(state, seat, right(state, seat)).state, at(0)).state;
    }
    const picture = right(state, 'b');
    const { state: over } = tap(state, 'b', picture);
    expect(over.phase).toEqual({ kind: 'over', last: { seat: 'b', picture } });
    expect(zas.result(over)).toEqual([['a', 'b'], ['c']]);
    expect(zas.deadline(over)).toBeNull();
  });

  it('gives each their own card, and only the middle to whoever watches', () => {
    const state = begun();
    expect(Object.keys(zas.view(state, { seats: ['b'] }).hands)).toEqual(['b']);
    const watching = zas.view(state, { seats: [] });
    expect(watching.hands).toEqual({});
    expect(watching.middle).toHaveLength(6);
  });
});

describe('Whoever leaves', () => {
  it('is last, and the others go on', () => {
    const { state, events } = zas.leave(begun(), 'a', at(0));
    expect(events).toEqual([{ kind: 'left', seat: 'a' }]);
    expect(zas.free(state)).toEqual(['b', 'c']);
    expect(zas.leave(state, 'b', at(0)).state.phase).toEqual({ kind: 'over', last: null });
    expect(zas.result(zas.leave(state, 'b', at(0)).state)).toEqual([['c'], ['a', 'b']]);
  });

  it('with a card just won, leaves the next one to the others', () => {
    const state = begun();
    const { state: won } = tap(state, 'a', right(state, 'a'));
    const { state: left } = zas.leave(won, 'a', at(0));
    const { state: next } = zas.timeout(left, at(9_000));
    expect(next.turn).toBe(2);
    expect(next.middle?.id).not.toBe(state.middle?.id);
    expect(shared(next, 'b')).toHaveLength(1);
  });

  it('while stopped, is no longer waited for', () => {
    const state = begun();
    const { state: missed } = tap(state, 'a', wrong(state, 'a'));
    expect(zas.deadline(zas.leave(missed, 'a', at(0)).state)).toBeNull();
  });
});
