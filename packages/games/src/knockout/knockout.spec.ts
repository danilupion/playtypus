import type { Moment } from '@playtypus/engine/game';
import type { AnyTrial } from '@playtypus/engine/testing/harness';

import { isRefusal } from '@playtypus/engine/game';
import { openRandom, testSeed } from '@playtypus/engine/random';
import { playThrough } from '@playtypus/engine/testing/harness';
import { describe, expect, it } from 'vitest';

import type { Hand, KnockoutConfig, KnockoutState } from './knockout.js';

import { knockoutTrial } from '../testing/trials.js';
import { beats, DRAWS, hands, knockout, REVEAL_MS, THROW_MS } from './knockout.js';

const at = (now = 0): Moment => ({ now, random: openRandom(testSeed(now + 1)) });
const start = (seats: string, config: Partial<KnockoutConfig> = {}): KnockoutState =>
  knockout.setup({ hands: 'classic', meet: 'together', ...config }, seats.split(''), at()).state;

/** Everyone throws, or lets the time go by; then the hands are taken off the table. */
const round = (state: KnockoutState, thrown: Readonly<Record<string, Hand>>): KnockoutState => {
  let now = state;
  for (const [seat, hand] of Object.entries(thrown)) {
    const told = knockout.play(now, seat, { kind: 'throw', hand }, at());
    if (isRefusal(told)) {
      throw new Error(told.refused);
    }
    now = told.state;
  }
  if (now.phase.kind === 'throw') {
    now = knockout.timeout(now, at(THROW_MS)).state;
  }
  return now.phase.kind === 'reveal' ? knockout.timeout(now, at(REVEAL_MS)).state : now;
};

describe('Hands', () => {
  it('each beats two and loses to two, and any two that differ have a winner', () => {
    for (const hand of hands) {
      expect(beats[hand]).toHaveLength(2);
      for (const other of hands.filter((each) => each !== hand)) {
        expect(beats[hand].includes(other)).not.toBe(beats[other].includes(hand));
      }
    }
  });

  it('lizard and Spock stay out of the classic', () => {
    expect(knockout.play(start('ab'), 'a', { kind: 'throw', hand: 'spock' }, at())).toEqual({
      refused: 'notThatHand',
    });
    expect(
      isRefusal(
        knockout.play(start('ab', { hands: 'spock' }), 'a', { kind: 'throw', hand: 'spock' }, at()),
      ),
    ).toBe(false);
  });
});

describe('Everyone together', () => {
  it('out go those who lose to more people than they beat', () => {
    // Two rocks, one paper and one scissors: the scissors lose to two and beat one.
    const state = round(start('abcd'), { a: 'rock', b: 'rock', c: 'paper', d: 'scissors' });
    expect(state.out).toEqual([['d']]);
    expect(round(state, { a: 'rock', b: 'rock', c: 'paper' }).out).toEqual([['d'], ['a', 'b']]);
  });

  it('not throwing loses to whoever did, and if nobody does it is a draw', () => {
    expect(round(start('abcd'), { a: 'rock', b: 'paper', c: 'scissors' }).out).toEqual([['d']]);
    expect(round(start('abcd'), {}).out).toEqual([]);
  });

  it('the last two play the best of three', () => {
    let state = round(start('abc'), { a: 'rock', b: 'rock', c: 'scissors' });
    state = round(state, { a: 'rock', b: 'paper' });
    expect(knockout.result(state)).toBeNull();
    state = round(state, { a: 'rock', b: 'scissors' });
    state = round(state, { a: 'paper', b: 'paper' });
    state = round(state, { a: 'rock', b: 'scissors' });
    expect(knockout.result(state)).toEqual([['a'], ['b'], ['c']]);
  });

  it.each([2, 5])('after five draws in a row, chance puts one out: %i players', (players) => {
    const seats = 'abcde'.slice(0, players);
    let state = start(seats);
    for (let draw = 1; draw <= DRAWS; draw += 1) {
      expect(state.out).toEqual([]);
      state = round(
        state,
        Object.fromEntries(seats.split('').map((seat) => [seat, 'rock' as const])),
      );
    }
    expect(state.out.flat()).toHaveLength(1);
  });

  it('sixteen people take about five throws to be two', () => {
    const seats = Array.from({ length: 16 }, (_, index) => `s${index + 1}`);
    let throws = 0;
    for (let seed = 0; seed < 100; seed += 1) {
      playThrough(
        knockoutTrial as AnyTrial,
        { hands: 'classic', meet: 'together' },
        seats,
        testSeed(seed),
        {
          mishaps: false,
          leaks: false,
          visit: ({ match: { state }, events }) => {
            const revealed = (events as readonly { kind: string }[]).some(
              (event) => event.kind === 'revealed',
            );
            throws +=
              revealed && ((state as KnockoutState).tables[0]?.seats.length ?? 0) > 2 ? 1 : 0;
          },
        },
      );
    }
    expect(throws / 100).toBeGreaterThan(2);
    expect(throws / 100).toBeLessThan(6);
  });
});

describe('Duels', () => {
  it('pair everyone, and with an odd number one rests', () => {
    const state = start('abcde', { meet: 'duels' });
    expect(state.tables.map((each) => each.seats.length)).toEqual([2, 2]);
    expect(new Set([...state.tables.flatMap((each) => each.seats), state.resting])).toEqual(
      new Set(['a', 'b', 'c', 'd', 'e']),
    );
    expect(knockout.waiting(state)).not.toContain(state.resting);
  });

  it('those who lose in the same round share a place, however long each duel took', () => {
    let state = start('abcd', { meet: 'duels' });
    const [[a, b], [c, d]] = state.tables.map((each) => each.seats) as [
      [string, string],
      [string, string],
    ];
    state = round(state, { [a]: 'rock', [b]: 'scissors', [c]: 'rock', [d]: 'scissors' });
    state = round(state, { [a]: 'rock', [b]: 'scissors', [c]: 'rock', [d]: 'rock' });
    expect(state.out).toEqual([[b]]);
    expect(knockout.waiting(state)).toEqual([c, d]);
    state = round(state, { [c]: 'rock', [d]: 'scissors' });
    expect(state.out).toEqual([[b, d]]);
    expect(new Set(knockout.waiting(state))).toEqual(new Set([a, c]));
  });

  it('whoever leaves gives theirs away', () => {
    const state = start('abcd', { meet: 'duels' });
    const [leaver = '', rival = ''] = state.tables[0]?.seats ?? [];
    const left = knockout.leave(state, leaver, at()).state;
    expect(left.out).toEqual([[leaver]]);
    expect(knockout.waiting(left)).not.toContain(rival);
    expect(knockout.play(left, rival, { kind: 'throw', hand: 'rock' }, at())).toEqual({
      refused: 'notYourTurn',
    });
  });
});

it('Nobody sees a hand before its time, but everybody sees who has thrown', () => {
  const told = knockout.play(start('abc'), 'a', { kind: 'throw', hand: 'rock' }, at());
  const state = isRefusal(told) ? start('abc') : told.state;
  expect(knockout.view(state, { seats: ['b'] }).phase).toMatchObject({ thrown: ['a'], mine: {} });
  expect(knockout.view(state, { seats: ['a'] }).phase).toMatchObject({
    thrown: ['a'],
    mine: { a: 'rock' },
  });
  expect(knockout.play(state, 'a', { kind: 'throw', hand: 'paper' }, at())).toEqual({
    refused: 'alreadyThrown',
  });
});
