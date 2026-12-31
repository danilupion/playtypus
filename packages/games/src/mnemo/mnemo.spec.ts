import type { Moment } from '@playtypus/engine/game';

import { isRefusal } from '@playtypus/engine/game';
import { openRandom, testSeed } from '@playtypus/engine/random';
import { describe, expect, it } from 'vitest';

import type { MnemoConfig, MnemoReason } from './config.js';
import type { Movement } from './living.js';
import type { MnemoState } from './mnemo.js';

import {
  classic,
  limits,
  mixOf,
  mnemoConfig,
  mnemoSeating,
  sizesOf,
  specialsOf,
} from './config.js';
import { afterMoving, drawMovement } from './living.js';
import { MISS_MS, mnemo, MOVE_MS, PEEK_MS, ROUND_MS, SHUFFLE_MS, SPECIAL_MS } from './mnemo.js';
import { READY_MS, STOP_MS } from './rush.js';
import { faceOf, type Special, specialOf, specials } from './special.js';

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
    ['real time', { realTime: true }, null],
    ['real time in mixed groups', { realTime: true, group: 'mixed' }, null],
    ['real time with a clock for turns', { realTime: true, turnSeconds: 10 }, 'notInRealTime'],
    [
      'real time on a living board',
      { realTime: true, living: { how: 'swap', every: 1 } },
      'notInRealTime',
    ],
    [
      'real time with special cards',
      { realTime: true, special: { kinds: ['bomb'], each: 1 } },
      'notInRealTime',
    ],
    ['mixed groups on 25 cards', { rows: 5, columns: 5, group: 'mixed' }, null],
    ['every special card, twice', { special: { kinds: [...specials], each: 2 } }, null],
    [
      'threes and special cards on 20',
      { rows: 5, columns: 4, group: 3, special: { kinds: ['bomb'], each: 1 } },
      null,
    ],
    ['more special than not', { special: { kinds: [...specials], each: 3 } }, 'tooManySpecial'],
    [
      'three pairs',
      { rows: 4, columns: 3, special: { kinds: [...specials], each: 1 } },
      'tooFewGroups',
    ],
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

describe('A living board', () => {
  const lives = (how: 'swap' | 'shift' | 'both', every = 1): Partial<MnemoConfig> => ({
    living: { how, every },
  });
  const facesOf = (state: MnemoState): string => state.cards.map(({ face }) => face).join('');
  /** `seat` misses, and the board moves if it's time. */
  const miss = (state: MnemoState, seat: string): ReturnType<typeof mnemo.timeout> => {
    const faces = facesOf(state);
    const other = faces.split('').findIndex((face) => face !== faces[0]);
    return mnemo.timeout(turnOver(state, seat, 0, other), at(MISS_MS));
  };
  const moveOf = ({ phase }: MnemoState): Movement | null =>
    phase.kind === 'moving' ? phase.move : null;

  it('moves a card to where another was, or a row one place, the last one going round', () => {
    const cards = 'abcdefghijkl'.split('');
    const after = (move: Movement): string => afterMoving(cards, move, 4).join('');
    expect(after({ kind: 'swap', cards: [1, 10] })).toBe('akcdefghijbl');
    expect(after({ kind: 'shift', row: 1, by: 1 })).toBe('abcdhefgijkl');
    expect(after({ kind: 'shift', row: 2, by: -1 })).toBe('abcdefghjkli');
  });

  it('says what moves, moves it, and only then does the next one play, with all their time', () => {
    const start = board('ffoobbddccgg', { ...lives('swap'), turnSeconds: 10 });
    const { state, events } = miss(start, 'a');
    const move = moveOf(state);
    expect(events).toEqual([
      { kind: 'closed', cards: [0, 2] },
      { kind: 'moving', move },
    ]);
    expect(facesOf(state)).toBe('ffoobbddccgg');
    expect(mnemo.waiting(state)).toEqual([]);
    expect(mnemo.play(state, 'b', { kind: 'turnOver', card: 0 }, at())).toEqual({
      refused: 'notYourTurn',
    });
    expect(mnemo.deadline(state)).toBe(MISS_MS + MOVE_MS);
    const settled = mnemo.timeout(state, at(MISS_MS + MOVE_MS));
    expect(settled.events).toEqual([{ kind: 'turn', seat: 'b' }]);
    expect(whoseTurn(settled.state)).toBe('b');
    expect(mnemo.deadline(settled.state)).toBe(MISS_MS + MOVE_MS + 10_000);
    expect(facesOf(settled.state)).toBe(
      move && afterMoving('ffoobbddccgg'.split(''), move, 3).join(''),
    );
  });

  it('moves every so many turns, whoever plays them', () => {
    let state = board('ffoobbddccgg', lives('both', 3));
    const moved: boolean[] = [];
    for (let turn = 0; turn < 6; turn += 1) {
      state = miss(state, whoseTurn(state) ?? '').state;
      moved.push(moveOf(state) !== null);
      state = moveOf(state) ? mnemo.timeout(state, at()).state : state;
    }
    expect(moved).toEqual([false, false, true, false, false, true]);
  });

  it('changes places only among cards that are face down, and moves only rows that have some', () => {
    const down = [4, 7, 8];
    for (let seed = 1; seed <= 60; seed += 1) {
      const { random } = at(seed);
      const swap = drawMovement('swap', down, 3, random);
      const shift = drawMovement('shift', down, 3, random);
      expect(swap.kind === 'swap' && new Set(swap.cards).size === 2).toBe(true);
      expect(swap.kind === 'swap' && swap.cards.every((card) => down.includes(card))).toBe(true);
      expect(shift.kind === 'shift' && [1, 2].includes(shift.row)).toBe(true);
    }
  });

  it('takes the found cards along with their row, still their finder’s', () => {
    const found = turnOver(board('ffoobbddccgg', lives('shift')), 'a', 0, 1);
    const phase = { kind: 'moving', seat: 'b', until: 0 } as const;
    const { state } = mnemo.timeout(
      { ...found, phase: { ...phase, move: { kind: 'shift', row: 0, by: 1 } } },
      at(),
    );
    expect(state.cards.slice(0, 3)).toEqual([
      { face: 'o', finder: null },
      { face: 'f', finder: 'a' },
      { face: 'f', finder: 'a' },
    ]);
  });

  it('goes on moving when whoever was next leaves, and starts calm in each round', () => {
    const { state } = miss(board('ffoobbddccgg', lives('swap')), 'a');
    const left = mnemo.leave(state, 'b', at()).state;
    expect(moveOf(left)).toEqual(moveOf(state));
    expect(whoseTurn(mnemo.timeout(left, at()).state)).toBe('c');
    const between: MnemoState = {
      ...board('ffoobbddccgg', lives('swap', 3)),
      calm: 2,
      phase: { kind: 'roundOver', until: 0 },
    };
    expect(mnemo.timeout(between, at()).state.calm).toBe(0);
  });

  it('leaves the state of the others as it was', () => {
    const { state } = miss(board('ffoobbddccgg'), 'a');
    expect(state).not.toHaveProperty('calm');
    expect(mnemoConfig.parse(classic)).toEqual(classic);
  });
});

describe('Special cards', () => {
  const letters: Record<string, Special> = {
    B: 'bomb',
    J: 'joker',
    P: 'peek',
    S: 'steal',
    K: 'skip',
    H: 'shuffle',
  };
  /** A board laid by hand, where a capital is a special card. */
  const laid = (faces: string, config: Partial<MnemoConfig> = {}, seats?: string[]): MnemoState => {
    const state = board(faces, { special: { kinds: [...specials], each: 1 }, ...config }, seats);
    return {
      ...state,
      cards: state.cards.map((card) => {
        const special = letters[card.face];
        return special ? { ...card, face: faceOf(special) } : card;
      }),
    };
  };
  /** Everyone has read it, and it does what it does. */
  const wait = (state: MnemoState): ReturnType<typeof mnemo.timeout> =>
    mnemo.timeout(state, at(mnemo.deadline(state) ?? 0));
  const play = (state: MnemoState, seat: string, ...cards: number[]): MnemoState =>
    cards.reduce((now, card) => {
      const next = turnOver(now, seat, card);
      return next.phase.kind === 'special' ? wait(next).state : next;
    }, state);
  const finders = (state: MnemoState): string =>
    state.cards.map(({ finder }) => finder ?? '-').join('');
  const facesOf = (state: MnemoState): string[] => state.cards.map(({ face }) => face);

  it('make up for the cards that would be left over, and are never too few', () => {
    const count = (config: Partial<MnemoConfig>): [groups: number, special: number] => {
      const all = { ...classic, ...config };
      expect(sizesOf(all).reduce((sum, size) => sum + size, specialsOf(all).length)).toBe(
        all.rows * all.columns,
      );
      return [sizesOf(all).length, specialsOf(all).length];
    };
    expect(count({ special: { kinds: [...specials], each: 1 } })).toEqual([12, 6]);
    expect(count({ special: { kinds: ['bomb'], each: 1 } })).toEqual([14, 2]);
    expect(count({ group: 4, special: { kinds: ['bomb', 'skip'], each: 2 } })).toEqual([6, 6]);
    expect(count({ group: 'mixed', special: { kinds: ['bomb'], each: 1 } })[1]).toBe(1);
    expect(specialsOf({ ...classic, special: { kinds: ['skip', 'bomb'], each: 1 } })).toEqual([
      'skip',
      'bomb',
    ]);
  });

  it('say what they are before doing it, with nobody playing meanwhile', () => {
    const state = turnOver(laid('ffKobbddccgo'), 'a', 2);
    expect(state.phase).toMatchObject({ kind: 'special', seat: 'a', card: 2, until: SPECIAL_MS });
    expect(mnemo.waiting(state)).toEqual([]);
    expect(mnemo.view(state, { seats: [] }).cards[2]).toEqual({
      face: faceOf('skip'),
      size: null,
      finder: 'a',
    });
    // It's nobody's group, and gives no points.
    expect(mnemo.view(state, { seats: [] }).players[0]?.round).toBe(0);
  });

  it('bomb: the turn ends, and the last group they got is nobody’s again', () => {
    const state = play(laid('ffooBbddccgb'), 'a', 0, 1, 2, 3);
    const { state: after, events } = wait(turnOver(state, 'a', 5, 4));
    expect(events).toEqual([
      { kind: 'lost', seat: 'a', cards: [2, 3] },
      { kind: 'closed', cards: [5] },
      { kind: 'turn', seat: 'b' },
    ]);
    expect(finders(after)).toBe('aa--a-------');
    // Without any, the turn is all there is to lose.
    expect(wait(turnOver(laid('ffooBbddccgb'), 'a', 4)).events).toEqual([
      { kind: 'turn', seat: 'b' },
    ]);
  });

  it('joker: completes the group of the card that’s open, and all of it is theirs', () => {
    const threes = play(laid('fffJoooddddd', { group: 3 }), 'a', 0, 3);
    expect(finders(threes)).toBe('aaaa--------');
    expect(whoseTurn(threes)).toBe('a');
    expect(mnemo.view(threes, { seats: [] }).players[0]?.round).toBe(2);
  });

  it('joker: by itself, waits open for the next card, and closes if there isn’t one', () => {
    const alone = play(laid('ffooJbddccgb'), 'a', 4);
    expect(alone.phase).toMatchObject({ kind: 'turn', open: [4] });
    expect(finders(play(alone, 'a', 8))).toBe('----a---aa--');
    const late = mnemo.timeout(alone, at()).state;
    expect(finders(late)).toBe('------------');
    expect(mnemo.view(late, { seats: ['a'] }).cards[4]?.face).toBeNull();
    // With the bomb after it, it's hidden again too.
    const both = play(laid('ffooJBddccgg'), 'a', 4, 5);
    expect(finders(both)).toBe('-----a------');
    expect(whoseTurn(both)).toBe('b');
  });

  it('peek: two cards that only they see, and the turn goes on where it was', () => {
    const choosing = play(laid('ffPobbddccgo'), 'a', 0, 2);
    expect(choosing.phase).toMatchObject({ kind: 'peek', open: [0], chosen: [] });
    expect(mnemo.play(choosing, 'a', { kind: 'turnOver', card: 0 }, at())).toEqual({
      refused: 'notThatCard',
    });
    const looking = turnOver(choosing, 'a', 1, 3);
    const seen = (seats: string[]): (string | null)[] =>
      mnemo.view(looking, { seats }).cards.map(({ face }) => face);
    expect([seen(['a'])[1], seen(['a'])[3]]).toEqual(['f', 'o']);
    expect(seen(['a']).filter(Boolean)).toHaveLength(4);
    for (const seats of [[], ['b'], ['b', 'c']]) {
      expect(seen(seats).filter(Boolean)).toEqual(['f', faceOf('peek')]);
      // They do know which ones.
      expect(mnemo.view(looking, { seats }).phase).toMatchObject({ chosen: [1, 3] });
    }
    expect(mnemo.play(looking, 'a', { kind: 'turnOver', card: 1 }, at())).toEqual({
      refused: 'notNow',
    });
    const done = mnemo.play(looking, 'a', { kind: 'seen' }, at());
    expect(isRefusal(done) ? done : done.state.phase).toMatchObject({ kind: 'turn', open: [0] });
    expect(mnemo.deadline(looking)).toBe(PEEK_MS);
    expect(wait(looking).state.phase).toMatchObject({ kind: 'turn', open: [0] });
  });

  it('steal: somebody else’s group, with its points', () => {
    const start = laid('ffooSbddccgb');
    const theirs: MnemoState = {
      ...play(start, 'a', 0, 1),
      phase: { kind: 'turn', seat: 'b', open: [], until: null },
    };
    const choosing = play(theirs, 'b', 4);
    expect(choosing.phase.kind).toBe('steal');
    expect(mnemo.play(choosing, 'b', { kind: 'turnOver', card: 2 }, at())).toEqual({
      refused: 'notThatCard',
    });
    const taken = turnOver(choosing, 'b', 1);
    expect(finders(taken)).toBe('bb--b-------');
    expect(whoseTurn(taken)).toBe('b');
    expect(taken.got).toEqual(['f']);
    // With nobody to take from, the turn just goes on.
    expect(play(start, 'a', 4).phase.kind).toBe('turn');
  });

  it('skip: the next player misses a turn, once', () => {
    const state = play(laid('foKfobddccgb'), 'a', 2);
    expect(mnemo.view(state, { seats: [] }).players.map(({ misses }) => misses)).toEqual([
      false,
      true,
      false,
    ]);
    const { state: next, events } = wait(turnOver(state, 'a', 0, 1));
    expect(events).toEqual([
      { kind: 'closed', cards: [0, 1] },
      { kind: 'skipped', seat: 'b' },
      { kind: 'turn', seat: 'c' },
    ]);
    const again = wait(turnOver(next, 'c', 0, 1)).state;
    expect(whoseTurn(again)).toBe('a');
    expect(whoseTurn(wait(turnOver(again, 'a', 0, 1)).state)).toBe('b');
    // Between two, whoever finds it plays again.
    const two = play(laid('foKfobddccgb', {}, ['a', 'b']), 'a', 2);
    expect(whoseTurn(wait(turnOver(two, 'a', 0, 1)).state)).toBe('a');
  });

  it('reshuffle: every card that’s face down may be anywhere else, and the rest stay', () => {
    const state = turnOver(play(laid('ffooHbddccgb'), 'a', 0, 1, 2), 'a', 4);
    const moving = wait(state);
    expect(moving.events).toEqual([{ kind: 'shuffling' }]);
    expect(mnemo.deadline(moving.state)).toBe(SPECIAL_MS + SHUFFLE_MS);
    const { state: after } = wait(moving.state);
    expect(after.phase).toMatchObject({ kind: 'turn', seat: 'a', open: [2] });
    expect(facesOf(after).slice(0, 3)).toEqual(['f', 'f', 'o']);
    expect(specialOf(facesOf(after)[4])).toBe('shuffle');
    expect(facesOf(after)).not.toEqual(facesOf(state));
    expect(facesOf(after).toSorted()).toEqual(facesOf(state).toSorted());
  });

  it('the round ends with the last group, whatever special cards nobody turned over', () => {
    const state = laid('ffooBSKHJPdd');
    const ended = play(state, 'a', 0, 1, 2, 3, 10, 11);
    expect(ended.phase.kind).toBe('over');
    expect(mnemo.result(ended)).toEqual([['a'], ['b', 'c']]);
  });

  it('whoever leaves halfway leaves whatever they were at', () => {
    for (const cards of [[2], [2, 3]]) {
      const state = turnOver(
        play(laid('ffPobbddccgo'), 'a', ...cards.slice(0, 1)),
        'a',
        ...cards.slice(1),
      );
      const left = mnemo.leave(state, 'a', at()).state;
      expect(whoseTurn(left)).toBe('b');
      expect(finders(left)).toBe('--a---------');
    }
    const skipped = play(laid('foKfobddccgb'), 'a', 2);
    expect(mnemo.leave(skipped, 'b', at()).state.missing).toEqual([]);
  });
});

describe('Real time', () => {
  /** Everybody's playing already. */
  const all = (faces: string, config: Partial<MnemoConfig> = {}): MnemoState => ({
    ...board(faces, { ...config, realTime: true }),
    phase: { kind: 'rush', tries: [] },
  });
  const refusal = (state: MnemoState, seat: string, card: number, now = 0): string | null => {
    const told = mnemo.play(state, seat, { kind: 'turnOver', card }, at(now));
    return isRefusal(told) ? told.refused : null;
  };
  const upIn = (state: MnemoState): number[] =>
    mnemo
      .view(state, { seats: [] })
      .cards.flatMap(({ face }, index) => (face === null ? [] : [index]));

  it('begins for everyone at once, after a moment to be ready', () => {
    const { state, events } = mnemo.setup({ ...classic, realTime: true }, ['a', 'b'], at());
    expect(events).toEqual([{ kind: 'dealt', round: 1 }]);
    expect(mnemo.free(state)).toEqual([]);
    expect(mnemo.deadline(state)).toBe(READY_MS);
    expect(refusal(state, 'a', 0)).toBe('tooLate');
    const gone = mnemo.timeout(state, at(READY_MS));
    expect(gone.events).toEqual([{ kind: 'go' }]);
    expect(mnemo.free(gone.state)).toEqual(['a', 'b']);
    // Nobody is waited for, and there's no hurry.
    expect(mnemo.waiting(gone.state)).toEqual([]);
    expect(mnemo.deadline(gone.state)).toBeNull();
  });

  it('needs a device each', () => {
    expect(mnemoSeating({ ...classic, realTime: true }).oneDeviceEach).toBe(true);
    expect(mnemoSeating(classic).oneDeviceEach).toBe(false);
  });

  it('gives a group to whoever turns over its last card, whoever turned over the rest', () => {
    const one = turnOver(all('AABBCCDDEEFF'), 'a', 0);
    const { cards, phase } = turnOver(one, 'b', 1);
    expect(cards.slice(0, 2).map(({ finder }) => finder)).toEqual(['b', 'b']);
    expect(phase).toEqual({ kind: 'rush', tries: [] });
  });

  it('gives it even to whoever was at another one, and they go on with theirs', () => {
    const state = turnOver(turnOver(all('AABBCCDDEEFF'), 'a', 0), 'b', 2);
    const { cards, phase } = turnOver(state, 'b', 1);
    expect(cards.slice(0, 2).map(({ finder }) => finder)).toEqual(['b', 'b']);
    expect(phase).toEqual({ kind: 'rush', tries: [{ seat: 'b', open: [2], until: null }] });
  });

  it('shows everyone what everyone turns over', () => {
    const state = turnOver(turnOver(all('AABBCCDDEEFF'), 'a', 0), 'b', 2);
    expect(upIn(state)).toEqual([0, 2]);
  });

  it('a miss stops only whoever makes it, for two seconds, and then their cards close', () => {
    const state = turnOver(turnOver(all('AABBCCDDEEFF'), 'b', 4), 'a', 0, 2);
    expect(mnemo.free(state)).toEqual(['b', 'c']);
    expect(refusal(state, 'a', 3)).toBe('tooLate');
    expect(upIn(state)).toEqual([0, 2, 4]);
    expect(mnemo.deadline(state)).toBe(STOP_MS);
    const { state: later, events } = mnemo.timeout(state, at(STOP_MS));
    expect(events).toEqual([{ kind: 'closed', cards: [0, 2] }]);
    expect(upIn(later)).toEqual([4]);
    expect(mnemo.free(later)).toEqual(['a', 'b', 'c']);
  });

  it('a missed card that’s still face up counts for the others', () => {
    const state = turnOver(all('AABBCCDDEEFF'), 'a', 0, 2);
    const taken = turnOver(state, 'b', 1);
    expect(taken.cards[0]?.finder).toBe('b');
    // The one who missed is still stopped, with what's left of it.
    expect(taken.phase).toEqual({
      kind: 'rush',
      tries: [{ seat: 'a', open: [2], until: STOP_MS }],
    });
    const both = turnOver(taken, 'c', 3);
    expect(both.phase).toEqual({ kind: 'rush', tries: [{ seat: 'a', open: [], until: STOP_MS }] });
    expect(mnemo.free(both)).toEqual(['b', 'c']);
    expect(mnemo.timeout(both, at(STOP_MS)).events).toEqual([]);
  });

  it('refuses whoever is late, without blame', () => {
    const state = turnOver(all('AABBCCDDEEFF'), 'a', 0);
    expect(refusal(state, 'b', 0)).toBe('tooLate');
    expect(refusal(turnOver(state, 'b', 1), 'a', 1)).toBe('tooLate');
    expect(refusal(state, 'b', 12)).toBe('tooLate');
  });

  it('whoever leaves closes what they had open, and the rest go on', () => {
    const state = turnOver(turnOver(all('AABBCCDDEEFF'), 'a', 0), 'b', 2);
    const left = mnemo.leave(state, 'a', at());
    expect(left.events).toEqual([
      { kind: 'left', seat: 'a' },
      { kind: 'closed', cards: [0] },
    ]);
    expect(upIn(left.state)).toEqual([2]);
    expect(mnemo.free(left.state)).toEqual(['b', 'c']);
    expect(mnemo.result(mnemo.leave(left.state, 'b', at()).state)).toEqual([['c'], ['a', 'b']]);
  });

  it('the last group ends the round, and the next one begins for everyone again', () => {
    const state = turnOver(
      all('AAABBBCCCDDD', { group: 3, match: { kind: 'first', wins: 2 } }),
      'a',
      ...Array.from({ length: 12 }, (_, card) => card),
    );
    expect(state.phase).toEqual({ kind: 'roundOver', until: ROUND_MS });
    expect(state.points['a']).toBe(8);
    const next = mnemo.timeout(state, at(ROUND_MS));
    expect(next.events).toEqual([{ kind: 'dealt', round: 2 }]);
    expect(next.state.phase).toEqual({ kind: 'ready', until: ROUND_MS + READY_MS });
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
