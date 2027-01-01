import type { Moment, SeatId } from '@playtypus/engine/game';

import { isRefusal } from '@playtypus/engine/game';
import { openRandom, testSeed } from '@playtypus/engine/random';
import { clues } from '@playtypus/pictures/clues';
import { decks } from '@playtypus/pictures/decks';
import { describe, expect, it } from 'vitest';

import { type IncognitoConfig, incognitoDecks, incognitoPresets } from './config.js';
import {
  COUNTED_MS,
  incognito,
  type IncognitoMove,
  type IncognitoState,
  OFFER,
  OPTIONS,
  TOLD_MS,
} from './incognito.js';

const random = openRandom(testSeed(3));
const at = (now = 0): Moment => ({ now, random });
const [{ config: aloud } = { config: {} as IncognitoConfig }] = incognitoPresets;

const FIVE = ['a', 'b', 'c', 'd', 'e'];
const dealt = (change: Partial<IncognitoConfig> = {}, seats: readonly SeatId[] = FIVE) =>
  incognito.setup({ ...aloud, ...change }, seats, at()).state;

const play = (state: IncognitoState, seat: SeatId, move: IncognitoMove, now = 0) => {
  const told = incognito.play(state, seat, move, at(now));
  if (isRefusal(told)) {
    throw new Error(told.refused);
  }
  return told.state;
};
const refusal = (state: IncognitoState, seat: SeatId, move: IncognitoMove) => {
  const told = incognito.play(state, seat, move, at());
  return isRefusal(told) ? told.refused : null;
};

/** Everyone has looked. */
const seen = (state: IncognitoState): IncognitoState =>
  state.phase.kind === 'looking'
    ? incognito.waiting(state).reduce((next, id) => play(next, id, { kind: 'seen' }), state)
    : state;
/** And given their clues. */
const heard = (state: IncognitoState): IncognitoState => {
  let next = seen(state);
  while (next.phase.kind === 'clue') {
    const { seat, offer } = next.phase;
    const [picture] = offer;
    next = play(next, seat, picture ? { kind: 'clue', picture } : { kind: 'said' });
  }
  return next;
};
/** Everyone votes for somebody, who votes for whoever isn't themselves. */
const voted = (state: IncognitoState, target: SeatId): IncognitoState =>
  incognito.waiting(state).reduce(
    (next, id) =>
      play(next, id, {
        kind: 'vote',
        for: id === target ? (state.seats.find((other) => other !== target) ?? null) : target,
      }),
    state,
  );
const innocent = (state: IncognitoState): SeatId =>
  state.seats.find((id) => id !== state.incognito) ?? '';
const viewOf = (state: IncognitoState, ...seats: SeatId[]) => incognito.view(state, { seats });

describe('The secret', () => {
  it('is for all but one, who only knows that they are it', () => {
    const state = dealt();
    const { cards } = viewOf(state, ...FIVE);
    expect(cards[state.incognito]).toBeNull();
    expect(FIVE.filter((id) => cards[id] === state.secret)).toHaveLength(4);
    // Nobody is told who it is, and whoever watches knows nothing.
    expect(viewOf(state, innocent(state))).toMatchObject({ incognito: null, secret: null });
    expect(viewOf(state).cards).toEqual({});
  });

  it('is one of those there will be to guess from, anywhere among them', () => {
    const places = new Set<number>();
    for (let round = 0; round < 60; round += 1) {
      const { options, secret } = dealt();
      expect(new Set(options).size).toBe(OPTIONS);
      places.add(options.indexOf(secret));
    }
    expect(places.size).toBe(OPTIONS);
  });
});

describe('The clues', () => {
  it('begin once everyone has looked, and go round as many times as was said', () => {
    const state = dealt({ laps: 2 });
    const first = play(state, 'a', { kind: 'seen' });
    expect(incognito.waiting(first)).toEqual(['b', 'c', 'd', 'e']);
    expect(refusal(first, 'a', { kind: 'seen' })).toBe('notYourTurn');
    const { given, order, phase } = heard(first);
    expect(given.map(({ seat }) => seat)).toEqual([...order, ...order]);
    expect(phase.kind).toBe('vote');
  });

  it('are one of twelve pictures, never one that somebody has given', () => {
    let state = seen(dealt({ clues: 'pictures', laps: 3 }));
    const used: string[] = [];
    while (state.phase.kind === 'clue') {
      const { seat, offer } = state.phase;
      expect(new Set(offer).size).toBe(OFFER);
      expect(offer.filter((picture) => used.includes(picture))).toEqual([]);
      // Only whoever has to choose gets them.
      const other = FIVE.find((id) => id !== seat) ?? '';
      expect(viewOf(state, other).phase).toMatchObject({ offer: [] });
      expect(viewOf(state, seat).phase).toMatchObject({ offer });
      const picture = offer[4] ?? '';
      used.push(picture);
      expect(refusal(state, seat, { kind: 'said' })).toBe('notAMove');
      expect(refusal(state, seat, { kind: 'clue', picture: 'penguin' })).toBe('notAMove');
      state = play(state, seat, { kind: 'clue', picture });
    }
    expect(viewOf(state).given.map(({ picture }) => picture)).toEqual(used);
  });

  it('are never of something that can be the secret', () => {
    const secrets = incognitoDecks.flatMap((deck) => decks[deck].pictures);
    const same = clues.filter((clue) =>
      secrets.some(({ id, name }) => id === clue.id || name.en === clue.name.en),
    );
    expect(same).toEqual([]);
  });

  it('are none, for whoever runs out of time', () => {
    const state = seen(dealt({ seconds: 30 }));
    expect(incognito.deadline(state)).toBe(30_000);
    const { state: next, events } = incognito.timeout(state, at(30_000));
    expect(next.given).toEqual([{ seat: state.order[0], picture: null, isGiven: false }]);
    expect(events).toEqual([{ kind: 'turn', seat: state.order[1], lap: 1 }]);
  });
});

describe('The vote', () => {
  it('is secret until everyone has voted, and can be changed until then', () => {
    const state = heard(dealt());
    const once = play(state, 'a', { kind: 'vote', for: 'b' });
    expect(viewOf(once, 'c').phase).toMatchObject({ voted: ['a'], mine: {} });
    expect(viewOf(once, 'a').phase).toMatchObject({ voted: ['a'], mine: { a: 'b' } });
    const twice = play(once, 'a', { kind: 'vote', for: 'c' });
    expect(viewOf(twice, 'a').phase).toMatchObject({ mine: { a: 'c' } });
    expect(refusal(twice, 'b', { kind: 'vote', for: 'b' })).toBe('notAMove');
  });

  it('catches nobody with a tie', () => {
    let state = heard(dealt({}, ['a', 'b', 'c', 'd']));
    for (const [id, target] of [
      ['a', 'b'],
      ['b', 'a'],
      ['c', 'a'],
      ['d', 'b'],
    ] as const) {
      state = play(state, id, { kind: 'vote', for: target });
    }
    expect(state.phase).toMatchObject({ kind: 'counted', caught: null });
    // Who it was isn't known yet.
    expect(viewOf(state, innocent(state)).incognito).toBeNull();
    const { state: told } = incognito.timeout(state, at(COUNTED_MS));
    expect(told.phase).toMatchObject({ kind: 'told', outcome: 'away' });
    expect(told.points[state.incognito]).toBe(2);
  });
});

describe('Whoever is incognito', () => {
  it('gets two points if somebody else is caught', () => {
    const state = heard(dealt());
    const { state: told } = incognito.timeout(voted(state, innocent(state)), at(COUNTED_MS));
    expect(told.phase).toMatchObject({ outcome: 'away', caught: innocent(state) });
    expect(viewOf(told)).toMatchObject({ incognito: state.incognito, secret: state.secret });
    expect(told.points).toEqual({ ...told.points, [state.incognito]: 2, [innocent(state)]: 0 });
  });

  it('has a last chance if caught: one point if they guess it, and one for the others if not', () => {
    const state = heard(dealt());
    const { state: last } = incognito.timeout(voted(state, state.incognito), at(COUNTED_MS));
    expect(incognito.waiting(last)).toEqual([state.incognito]);
    // Everyone sees what there is to choose from, and whoever watches isn't told which it is.
    expect(viewOf(last)).toMatchObject({ incognito: state.incognito, secret: null });
    expect(viewOf(last).phase).toMatchObject({ options: state.options });

    const right = play(last, state.incognito, { kind: 'guess', picture: state.secret });
    expect(right.phase).toMatchObject({ outcome: 'guessed' });
    expect(Object.values(right.points).toSorted((a, b) => a - b)).toEqual([0, 0, 0, 0, 1]);

    const other = state.options.find((picture) => picture !== state.secret) ?? '';
    const wrong = play(last, state.incognito, { kind: 'guess', picture: other });
    expect(wrong.phase).toMatchObject({ outcome: 'failed', guess: other });
    expect(wrong.points[state.incognito]).toBe(0);
    expect(Object.values(wrong.points).toSorted((a, b) => a - b)).toEqual([0, 1, 1, 1, 1]);
  });
});

describe('A match', () => {
  it('has as many secrets as was said, and then whoever has most points wins', () => {
    let state = dealt({ rounds: 3 });
    const secrets: string[] = [];
    for (let round = 1; round <= 3; round += 1) {
      expect(state.round).toBe(round);
      secrets.push(state.secret);
      const counted = voted(heard(state), innocent(state));
      const { state: told } = incognito.timeout(counted, at(COUNTED_MS));
      expect(incognito.result(told)).toBeNull();
      state = incognito.timeout(told, at(COUNTED_MS + TOLD_MS)).state;
    }
    expect(state.phase.kind).toBe('over');
    const [first = []] = incognito.result(state) ?? [];
    const best = Math.max(...Object.values(state.points));
    expect(first.every((id) => state.points[id] === best)).toBe(true);
  });

  it('goes on without somebody who leaves, and tells who it was if it was them', () => {
    const state = seen(dealt());
    const one = innocent(state);
    const { state: without } = incognito.leave(state, one, at());
    expect(without.phase.kind).toBe('clue');
    expect(heard(without).given.some(({ seat }) => seat === one)).toBe(false);

    const { state: told } = incognito.leave(state, state.incognito, at());
    expect(told.phase).toMatchObject({ kind: 'told', outcome: null });
    expect(Object.values(told.points)).toEqual([0, 0, 0, 0, 0]);
  });

  it('is over with fewer than three', () => {
    const state = seen(dealt({}, ['a', 'b', 'c']));
    const { state: over } = incognito.leave(state, 'a', at());
    expect(over.phase.kind).toBe('over');
    expect(incognito.result(over)).toEqual([['b', 'c'], ['a']]);
  });

  it('has everyone vote again if somebody leaves meanwhile', () => {
    const state = heard(dealt());
    const one = innocent(state);
    const other = state.seats.find((id) => id !== one) ?? '';
    const once = play(state, other, { kind: 'vote', for: one });
    const { state: left } = incognito.leave(once, one, at());
    expect(incognito.waiting(left)).toHaveLength(4);
  });
});
