import type { Moment, SeatId } from '@playtypus/engine/game';

import { isRefusal } from '@playtypus/engine/game';
import { openRandom, testSeed } from '@playtypus/engine/random';
import { describe, expect, it } from 'vitest';

import { type DoodleConfig, doodleConfig, doodlePresets, kinds, limits } from './config.js';
import {
  BLANK_MS,
  CHOOSE_MS,
  doodle,
  type DoodleMove,
  type DoodleState,
  ink,
  OFFER,
  TOLD_MS,
  TRIES,
} from './doodle.js';

const random = openRandom(testSeed(5));
const at = (now: number): Moment => ({ now, random });
const [{ config: sketch } = { config: {} as DoodleConfig }] = doodlePresets;
const LINE = [100, 100, 200, 200];

const begun = (seats: readonly SeatId[] = ['a', 'b', 'c'], change: Partial<DoodleConfig> = {}) =>
  doodle.setup({ ...sketch, ...change }, seats, at(0)).state;
const move = (state: DoodleState, seat: SeatId, what: DoodleMove, now = 0) => {
  const told = doodle.play(state, seat, what, at(now));
  if (isRefusal(told)) {
    throw new Error(told.refused);
  }
  return told;
};
const refusal = (state: DoodleState, seat: SeatId, what: DoodleMove) => {
  const told = doodle.play(state, seat, what, at(0));
  return isRefusal(told) ? told.refused : null;
};
const offered = ({ phase }: DoodleState): readonly string[] =>
  phase.kind === 'choosing' ? phase.offer : [];
const secretOf = ({ phase }: DoodleState): string => ('picture' in phase ? phase.picture : '');
const line = (change: Partial<Extract<DoodleMove, { kind: 'ink' }>> = {}): DoodleMove => ({
  kind: 'ink',
  stroke: 1,
  colour: 0,
  thick: false,
  from: 0,
  points: LINE,
  ...change,
});
/** With something on the sheet already. */
const drawing = (state = begun()): DoodleState => {
  const chosen = move(state, state.artist, { kind: 'choose', picture: offered(state)[0] ?? '' });
  return move(chosen.state, state.artist, line()).state;
};
const others = (state: DoodleState): SeatId[] =>
  state.seats.filter((id) => id !== state.artist && !state.gone.includes(id));
const guess = (state: DoodleState, seat: SeatId, picture = secretOf(state)) =>
  move(state, seat, { kind: 'guess', picture, turn: state.turn });
const wrongs = (state: DoodleState): string[] =>
  state.options.filter((id) => id !== secretOf(state));
const timeUp = (state: DoodleState) => doodle.timeout(state, at(doodle.deadline(state) ?? 0));

describe('What’s drawn', () => {
  it('is one of three that only whoever draws is told, all of them among those to guess from', () => {
    const state = begun();
    const view = doodle.view(state, { seats: [state.artist] });
    expect(view.offer).toHaveLength(OFFER);
    expect(state.options).toHaveLength(sketch.options);
    expect(view.offer.every((id) => state.options.includes(id))).toBe(true);
    for (const seats of [[], others(state)]) {
      expect(doodle.view(state, { seats })).toMatchObject({
        offer: [],
        options: [],
        picture: null,
      });
    }
  });

  it('is of the same kind as the rest to guess from', () => {
    for (let time = 0; time < 20; time += 1) {
      const { options } = begun();
      const from = Object.values(kinds).filter((kind) =>
        options.every((id) => kind.some((each) => each.id === id)),
      );
      expect(from).toHaveLength(1);
    }
  });

  it('is never the same twice, in the longest match there can be', () => {
    const seats = Array.from({ length: limits.players.max }, (_, index) => `s${index}`);
    let state = begun(seats, { from: 'animals', laps: 3 });
    const drawn: string[] = [];
    while (state.phase.kind !== 'over') {
      if (state.phase.kind === 'choosing') {
        state = drawing(state);
        drawn.push(secretOf(state));
      }
      ({ state } = timeUp(state));
    }
    expect(drawn).toHaveLength(24);
    expect(new Set(drawn).size).toBe(24);
    for (const id of seats) {
      expect(state.points[id]).toBe(0);
    }
  });

  it('is chosen by chance if nobody does, and nobody has to draw', () => {
    const state = begun();
    expect(doodle.deadline(state)).toBe(CHOOSE_MS);
    const { state: chosen } = timeUp(state);
    expect(offered(state)).toContain(secretOf(chosen));
    const { state: next, events } = move(state, state.artist, { kind: 'pass' });
    expect(events[0]).toEqual({ kind: 'passed', seat: state.artist });
    expect(next.turn).toBe(2);
    expect(next.artist).not.toBe(state.artist);
  });
});

describe('The drawing', () => {
  it('has all its time from the first line, and without one it’s somebody else’s turn', () => {
    const state = begun();
    const picture = offered(state)[0] ?? '';
    const blank = move(state, state.artist, { kind: 'choose', picture }, 1000).state;
    expect(doodle.deadline(blank)).toBe(1000 + BLANK_MS);
    expect(doodle.waiting(blank)).toEqual([state.artist]);
    const started = move(blank, state.artist, line(), 5000).state;
    expect(doodle.deadline(started)).toBe(5000 + sketch.seconds * 1000);
    expect(doodle.waiting(started)).toEqual([]);
    expect(timeUp(blank).events).toEqual([
      { kind: 'passed', seat: state.artist },
      expect.objectContaining({ kind: 'turn', turn: 2 }),
    ]);
  });

  it('goes on from where it was, and hearing it twice changes nothing', () => {
    const state = drawing();
    const more = line({ from: 4, points: [300, 300] });
    const once = move(state, state.artist, more).state;
    expect(once.strokes).toEqual([{ id: 1, colour: 0, thick: false, points: [...LINE, 300, 300] }]);
    expect(move(once, state.artist, more).state.strokes).toEqual(once.strokes);
    // With a hole in the middle it isn't a stroke.
    expect(refusal(once, state.artist, line({ from: 20 }))).toBe('tooLate');
  });

  it('can be taken back, one stroke or all of it', () => {
    const one = drawing();
    const two = move(one, one.artist, line({ stroke: 2, colour: 3, thick: true })).state;
    expect(two.strokes).toHaveLength(2);
    expect(move(two, one.artist, { kind: 'erase', keep: 1 }).state.strokes).toEqual(one.strokes);
    expect(move(two, one.artist, { kind: 'erase', keep: 0 }).state.strokes).toEqual([]);
    // A stroke from before doesn't come back on its own.
    expect(refusal(two, one.artist, line({ stroke: 1 }))).toBe('tooLate');
  });

  it('is only for whoever it’s the turn of, and has an end', () => {
    const state = drawing();
    const [other = ''] = others(state);
    expect(refusal(state, other, line({ stroke: 2 }))).toBe('tooLate');
    const points = Array.from({ length: ink.inAMessage }, () => 5);
    let full = state;
    let refused: string | null = null;
    for (let from = 0; refused === null; from += points.length) {
      const what = line({ stroke: 2, from, points });
      refused = refusal(full, state.artist, what);
      full = refused === null ? move(full, state.artist, what).state : full;
    }
    expect(refused).toBe('noMoreInk');
    expect(full.strokes.flatMap((each) => each.points).length).toBeLessThanOrEqual(ink.inAll);
  });
});

describe('Guessing', () => {
  it('is worth more the sooner, and whoever draws has one for each', () => {
    let state = drawing(begun(['a', 'b', 'c', 'd', 'e']));
    const { artist } = state;
    const order = others(state);
    for (const [index, id] of order.entries()) {
      const told = guess(state, id);
      ({ state } = told);
      expect(told.events[0]).toEqual({ kind: 'right', seat: id, points: [3, 2, 1, 1][index] });
    }
    // With nobody left to guess, there's nothing to wait for.
    expect(state.phase).toMatchObject({ kind: 'told' });
    expect(order.map((id) => state.points[id])).toEqual([3, 2, 1, 1]);
    expect(state.points[artist]).toBe(3);
  });

  it('wrong three times is the end of it, for that one', () => {
    let state = drawing();
    const [one = '', two = ''] = others(state);
    const [first = ''] = wrongs(state);
    for (const picture of wrongs(state).slice(0, TRIES)) {
      ({ state } = guess(state, one, picture));
    }
    expect(doodle.free(state)).toEqual([state.artist, two]);
    expect(refusal(state, one, { kind: 'guess', picture: secretOf(state), turn: 1 })).toBe(
      'tooLate',
    );
    expect(doodle.view(state, { seats: [two] })).toMatchObject({ wrong: [], picture: null });
    expect(doodle.view(state, { seats: [one] }).wrong).toContain(first);
    const { state: told } = guess(state, two);
    expect(told.phase.kind).toBe('told');
    expect(told.points[state.artist]).toBe(1);
  });

  it('the same wrong one twice costs nothing, nor one from the drawing before', () => {
    const state = drawing();
    const [one = ''] = others(state);
    const [picture = ''] = wrongs(state);
    const { state: after } = guess(state, one, picture);
    expect(refusal(after, one, { kind: 'guess', picture, turn: 1 })).toBe('tooLate');
    expect(refusal(after, one, { kind: 'guess', picture: secretOf(state), turn: 0 })).toBe(
      'tooLate',
    );
  });

  it('ends with its time, and everyone sees what it was', () => {
    const state = drawing();
    const { state: told, events } = timeUp(state);
    expect(events).toEqual([{ kind: 'told', artist: state.artist, picture: secretOf(state) }]);
    expect(doodle.view(told, { seats: [] }).picture).toBe(secretOf(state));
    expect(doodle.deadline(told)).toBe((doodle.deadline(state) ?? 0) + TOLD_MS);
    expect(timeUp(told).state).toMatchObject({ turn: 2, strokes: [], wrong: {}, right: [] });
  });
});

describe('Whoever goes', () => {
  it('if it was their turn, takes the drawing along; if not, nobody waits for them', () => {
    const state = drawing(begun(['a', 'b', 'c', 'd']));
    const next = doodle.leave(state, state.artist, at(0));
    expect(next.state).toMatchObject({ turn: 2, strokes: [] });
    expect(next.state.next).not.toContain(state.artist);

    const [one = '', two = '', three = ''] = others(state);
    const most = guess(guess(state, one).state, two).state;
    expect(most.phase.kind).toBe('drawing');
    expect(doodle.leave(most, three, at(0)).state.phase.kind).toBe('told');
  });

  it('ends it with fewer than two, and is last', () => {
    const state = guess(drawing(), others(drawing())[0] ?? '').state;
    const [gone = '', stays = ''] = state.seats;
    const last = state.seats[2] ?? '';
    const two = doodle.leave(state, gone, at(0)).state;
    const one = doodle.leave(two, stays, at(0)).state;
    expect(one.phase.kind).toBe('over');
    expect(doodle.result(one)).toEqual([[last], [gone, stays]]);
  });
});

it('has quick choices that are possible', () => {
  for (const { config } of doodlePresets) {
    expect(doodleConfig.parse(config)).toEqual(config);
  }
});
