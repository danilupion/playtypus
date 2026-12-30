import type { Moment } from '@playtypus/engine/game';

import { isRefusal } from '@playtypus/engine/game';
import { openRandom, testSeed } from '@playtypus/engine/random';
import { describe, expect, it } from 'vitest';

import type { MnemoConfig, MnemoReason } from './config.js';
import type { MnemoState } from './mnemo.js';

import { classic, limits, mixOf, mnemoConfig, mnemoSeating, sizesOf } from './config.js';
import { MISS_MS, mnemo, ROUND_MS } from './mnemo.js';

const at = (now = 0): Moment => ({ now, random: openRandom(testSeed(now + 1)) });

/** A board laid by hand, `a` to begin: 12 cards, each letter a face. */
const board = (
  faces: string,
  config: Partial<MnemoConfig> = {},
  seats = ['a', 'b', 'c'],
): MnemoState => {
  const { state } = mnemo.setup({ ...classic, rows: 4, columns: 3, ...config }, seats, at());
  return {
    ...state,
    opener: 'a',
    cards: faces.split('').map((face) => ({ face, finder: null })),
    phase: { kind: 'turn', seat: 'a', open: [], until: null },
  };
};

const turnOver = (state: MnemoState, seat: string, ...cards: number[]): MnemoState =>
  cards.reduce((now, card) => {
    const told = mnemo.play(now, seat, { kind: 'turnOver', card }, at());
    if (isRefusal(told)) {
      throw new Error(told.refused);
    }
    return told.state;
  }, state);

const whoseTurn = (state: MnemoState): string | undefined => mnemo.waiting(state)[0];

describe('Settings', () => {
  it.each<[string, Partial<MnemoConfig>, MnemoReason | null]>([
    ['the classic', {}, null],
    ['9 cards', { rows: 3, columns: 3, group: 3 }, 'tooFewCards'],
    ['threes on 20 cards', { rows: 5, columns: 4, group: 3 }, 'cardsLeftOver'],
    ['fours on 30 cards', { group: 4 }, 'cardsLeftOver'],
    ['two groups of six', { rows: 4, columns: 3, group: 6 }, 'tooFewGroups'],
    ['30 pairs of clocks', { rows: 10, columns: 6, deck: 'clocks' }, 'deckTooSmall'],
    ['20 threes of clocks', { rows: 10, columns: 6, group: 3, deck: 'clocks' }, null],
    ['mixed groups on 25 cards', { rows: 5, columns: 5, group: 'mixed' }, null],
    ['mixed groups on 60 clocks', { rows: 10, columns: 6, group: 'mixed', deck: 'clocks' }, null],
  ])('%s', (_, config, reason) => {
    const checked = mnemoConfig.safeParse({ ...classic, ...config });
    expect(checked.error?.issues.map((issue) => issue.message) ?? []).toEqual(
      reason ? [reason] : [],
    );
  });

  it('refuse what they do not know', () => {
    expect(mnemoConfig.safeParse({ ...classic, cheat: true }).success).toBe(false);
  });

  it('leave a group for everyone', () => {
    expect(mnemoSeating(classic)).toMatchObject({ min: 2, max: 8, oneDeviceEach: false });
    expect(mnemoSeating({ ...classic, rows: 4, columns: 3 }).max).toBe(6);
  });
});

describe('A turn', () => {
  it('goes on for whoever finds a group, which stays on the board as theirs', () => {
    const state = turnOver(board('ffoobbddccgg'), 'a', 0, 1);
    expect(whoseTurn(state)).toBe('a');
    const view = mnemo.view(state, { seats: [] });
    expect(view.cards.slice(0, 3)).toEqual([
      { face: 'f', size: 2, finder: 'a' },
      { face: 'f', size: 2, finder: 'a' },
      { face: null, size: null, finder: null },
    ]);
    expect(view.players[0]).toMatchObject({ seat: 'a', round: 1 });
  });

  it('ends at the first card that is not like the others, however many are left to turn over', () => {
    const missed = turnOver(
      board('ffffooooddddgggg'.slice(0, 16), { rows: 4, columns: 4, group: 4 }),
      'a',
      0,
      4,
    );
    expect(missed.phase).toMatchObject({ kind: 'miss', open: [0, 4], until: MISS_MS });
    expect(mnemo.play(missed, 'a', { kind: 'turnOver', card: 1 }, at())).toEqual({
      refused: 'notYourTurn',
    });
    const { state, events } = mnemo.timeout(missed, at(MISS_MS));
    expect(whoseTurn(state)).toBe('b');
    expect(events).toEqual([
      { kind: 'closed', cards: [0, 4] },
      { kind: 'turn', seat: 'b' },
    ]);
    expect(mnemo.view(state, { seats: ['a'] }).cards.every((card) => card.face === null)).toBe(
      true,
    );
  });

  it('runs out, with the clock started anew by each find', () => {
    const { state: started } = mnemo.setup({ ...classic, turnSeconds: 10 }, ['a', 'b'], at());
    expect(mnemo.deadline(started)).toBe(10_000);
    const clocked: MnemoState = {
      ...board('ffoobbddccgg', { turnSeconds: 10 }),
      phase: { kind: 'turn', seat: 'a', open: [0], until: 10_000 },
    };
    const found = mnemo.play(clocked, 'a', { kind: 'turnOver', card: 1 }, at(7_000));
    expect(isRefusal(found) ? null : mnemo.deadline(found.state)).toBe(17_000);
    expect(whoseTurn(mnemo.timeout(clocked, at(10_000)).state)).toBe('b');
  });

  it('refuses a card that is open, found or not there', () => {
    const state = turnOver(board('ffoobbddccgg'), 'a', 0, 1, 2);
    for (const card of [0, 2, 12]) {
      expect(mnemo.play(state, 'a', { kind: 'turnOver', card }, at())).toEqual({
        refused: 'notThatCard',
      });
    }
  });

  it('passes over whoever has left, and closes what they had open', () => {
    const left = mnemo.leave(turnOver(board('ffoobbddccgg'), 'a', 0), 'a', at()).state;
    expect(whoseTurn(left)).toBe('b');
    expect(mnemo.view(left, { seats: [] }).cards[0]?.face).toBeNull();
    const missed = turnOver(turnOver(left, 'b', 0, 2), 'b');
    expect(whoseTurn(mnemo.timeout(missed, at()).state)).toBe('c');
    const only = mnemo.leave(left, 'b', at()).state;
    expect(mnemo.result(only)).toEqual([['c'], ['a', 'b']]);
  });
});

describe('Mixed groups', () => {
  it('are pairs, threes and fours, as many of each as the cards allow', () => {
    expect(mixOf(12)).toEqual({ pairs: 1, threes: 2, fours: 1 });
    expect(mixOf(30)).toEqual({ pairs: 3, threes: 4, fours: 3 });
    for (let cards: number = limits.cards.min; cards <= limits.cards.max; cards += 1) {
      const { pairs, threes, fours } = mixOf(cards);
      expect(pairs * 2 + threes * 3 + fours * 4).toBe(cards);
      expect(Math.min(pairs, threes, fours)).toBeGreaterThan(0);
      expect(Math.max(pairs, threes, fours) - Math.min(pairs, threes, fours)).toBeLessThan(3);
      expect(pairs + threes + fours).toBeGreaterThanOrEqual(limits.groups);
    }
  });

  it('are dealt as the settings say', () => {
    const { state } = mnemo.setup({ ...classic, group: 'mixed' }, ['a', 'b'], at(3));
    const sizes = [...new Set(state.cards.map(({ face }) => face))]
      .map((face) => state.cards.filter((card) => card.face === face).length)
      .toSorted((a, b) => a - b);
    expect(sizes).toEqual(sizesOf(state.config));
  });

  it('say how many there are of a card once it shows, and are found with the last one', () => {
    const state = board('ffoooddddggg', { group: 'mixed' });
    const one = turnOver(state, 'a', 2);
    expect(mnemo.view(one, { seats: [] }).cards.map(({ size }) => size)).toEqual(
      state.cards.map((_, index) => (index === 2 ? 3 : null)),
    );
    const two = turnOver(one, 'a', 3);
    expect(two.phase).toMatchObject({ kind: 'turn', open: [2, 3] });
    const pair = turnOver(turnOver(two, 'a', 4), 'a', 0, 1);
    // Two for the three, one for the pair.
    expect(mnemo.view(pair, { seats: [] }).players[0]).toMatchObject({ seat: 'a', round: 3 });
  });
});

describe('Points and rounds', () => {
  it('a point for every card after the first', () => {
    const threes = turnOver(board('fffooobbbddd', { group: 3 }), 'a', 0, 1, 2);
    expect(mnemo.view(threes, { seats: [] }).players[0]?.round).toBe(2);
  });

  /** `a` finds the first groups, `b` the rest: `b`'s turn comes with nobody missing. */
  const share = (state: MnemoState, pairs: number): MnemoState => {
    let now = state;
    for (let pair = 0; pair < 6; pair += 1) {
      const seat = pair < pairs ? 'a' : 'b';
      now = { ...now, phase: { kind: 'turn', seat, open: [], until: null } };
      now = turnOver(now, seat, pair * 2, pair * 2 + 1);
    }
    return now;
  };
  const faces = 'ffoobbddccgg';
  const again = (state: MnemoState, pairs: number): MnemoState => {
    const next = mnemo.timeout(state, at(ROUND_MS)).state;
    return share({ ...next, cards: board(faces).cards }, pairs);
  };

  it('a tied match is shared, and nobody else is first', () => {
    expect(mnemo.result(share(board(faces), 3))).toEqual([['a', 'b'], ['c']]);
  });

  it('the best of three: most rounds, then most points; each round the next player begins', () => {
    const config = { match: { kind: 'rounds', rounds: 3, by: 'rounds' } } as const;
    const one = share(board(faces, config), 6);
    expect(mnemo.result(one)).toBeNull();
    expect(mnemo.deadline(one)).toBe(ROUND_MS);
    expect(whoseTurn(mnemo.timeout(one, at(ROUND_MS)).state)).toBe('b');
    // Six pairs to none, then two to four twice: more points for `a`, more rounds for `b`.
    expect(mnemo.result(again(again(one, 2), 2))).toEqual([['b'], ['a'], ['c']]);
    // A tie counts for both, so one each and a tie is even: points decide.
    expect(mnemo.result(again(again(one, 2), 3))).toEqual([['a'], ['b'], ['c']]);
  });

  it('three rounds by points', () => {
    const config = { match: { kind: 'rounds', rounds: 3, by: 'points' } } as const;
    expect(mnemo.result(again(again(share(board(faces, config), 6), 2), 2))).toEqual([
      ['a'],
      ['b'],
      ['c'],
    ]);
  });

  it('the first to win two', () => {
    const config = { match: { kind: 'first', wins: 2 } } as const;
    const one = again(share(board(faces, config), 6), 2);
    expect(mnemo.result(one)).toBeNull();
    expect(mnemo.result(again(one, 1))).toEqual([['b'], ['a'], ['c']]);
  });
});
