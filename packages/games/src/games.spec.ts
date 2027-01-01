import type { AnyTrial, Trial } from '@playtypus/engine/testing/harness';

import { isRefusal } from '@playtypus/engine/game';
import { openRandom, testSeed } from '@playtypus/engine/random';
import { playThrough, replay, someSeats } from '@playtypus/engine/testing/harness';
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import type { MnemoConfig } from './mnemo/config.js';
import type { Movement } from './mnemo/living.js';

import { games } from './games.js';
import { mnemo } from './mnemo/mnemo.js';
import { incognitoTrial, knockoutTrial, mnemoTrial, trials } from './testing/trials.js';

it('Every game is on trial', () => {
  expect(trials.map((trial) => trial.game)).toEqual(games);
});

type Saved = Parameters<typeof replay>[1];

const cases = trials.map((trial) => ({ id: trial.game.id, trial }));

describe.each(cases)('$id', ({ id, trial }) => {
  const { game } = trial;

  it('starts from settings it accepts', () => {
    for (const preset of game.presets) {
      expect(game.config.safeParse(preset.config).error).toBeUndefined();
    }
    expect(new Set(game.presets.map((preset) => preset.id)).size).toBe(game.presets.length);
  });

  it.each(game.presets)('ends, keeps its secrets and can be saved: $id', ({ config }) => {
    const { min, max } = game.seating(config);
    for (let seed = 0; seed < 12; seed += 1) {
      const players = [min, max][seed] ?? openRandom(testSeed(seed)).int(min, max);
      const seats = Array.from({ length: players }, (_, index) => `s${index + 1}`);
      playThrough(trial, config, seats, testSeed(seed), { mishaps: seed % 3 > 0 });
    }
  });

  it('ends, keeps its secrets and can be saved: 240 random settings', { timeout: 60_000 }, () => {
    for (let round = 0; round < 240; round += 1) {
      const seed = testSeed(1_000 + round);
      const random = openRandom({ ...seed, used: 500_000 });
      const config = trial.config(random);
      playThrough(trial, config, someSeats(trial, config, random), seed, {
        leaks: round % 3 === 0,
      });
    }
  });

  it('gives the same match from the same seed, and another from another', () => {
    const config = game.presets[0]?.config;
    const log = (seed: number): string => {
      const states: unknown[] = [];
      playThrough(trial, config, ['a', 'b', 'c'], testSeed(seed), {
        visit: (played) => states.push(played),
      });
      return JSON.stringify(states);
    };
    expect(log(5)).toBe(log(5));
    expect(log(5)).not.toBe(log(6));
  });

  // Matches played once by this version, move by move: today's rules must take them to the same place. If this fails and
  // the change is on purpose, raise the game's `version`: that starts a new file, and is what tells the API that the
  // matches being played were saved by other rules.
  it('means what it meant when it was saved', async () => {
    const saved = `../saved/${id}-v${String(game.version)}`;
    const read = (file: string): Saved[] | null => {
      const path = new URL(file, import.meta.url);
      return existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as Saved[]) : null;
    };
    const play = ({ config }: { config: unknown }): Saved => {
      const seats = ['a', 'b', 'c'];
      const played: Saved['played'][number][] = [];
      playThrough(trial, config, seats, testSeed(9), {
        visit: ({ action, now }) => {
          if (action) {
            played.push({ now, action });
          }
        },
      });
      return { config, seats, seed: testSeed(9), played };
    };
    const first = read(`${saved}.json`) ?? game.presets.map(play);
    const isIn = (config: unknown): boolean =>
      first.some((match) => JSON.stringify(match.config) === JSON.stringify(config));
    // A preset that came later, while the rules still mean the same, has a file to itself.
    const later = game.presets
      .filter(({ config }) => !isIn(config))
      .map((preset): [string, Saved[]] => {
        const file = `${saved}-${preset.id}.json`;
        return [file, read(file) ?? [play(preset)]];
      });
    for (const [file, matches] of [[`${saved}.json`, first] as const, ...later]) {
      const again = matches.map(({ config, seats, seed, played }) => {
        const states = replay(trial, { config, seats, seed, played }).map((match) => match.state);
        return {
          config,
          seats,
          seed,
          played,
          middle: states[Math.floor(states.length / 2)],
          end: states.at(-1),
        };
      });
      await expect(
        `[\n${again.map((match) => JSON.stringify(match)).join(',\n')}\n]\n`,
      ).toMatchFileSnapshot(file);
    }
  });
});

describe('The harness notices', () => {
  /** The same game, with something changed. */
  const spoil = <Config, State, Move, View, Event>(
    trial: Trial<Config, State, Move, View, Event>,
    change: (game: Trial<Config, State, Move, View, Event>['game']) => Partial<typeof game>,
  ): AnyTrial => ({ ...trial, game: { ...trial.game, ...change(trial.game) } });

  const play = (trial: AnyTrial) => (): void => {
    for (let seed = 0; seed < 5; seed += 1) {
      playThrough(trial, trial.game.presets[0]?.config, ['a', 'b', 'c'], testSeed(seed), {
        mishaps: false,
      });
    }
  };

  it('ids given to the cards before shuffling them', () => {
    const spoilt = spoil(mnemoTrial, (game) => ({
      view: (state, viewer) => {
        const faces = state.cards.map((card) => card.face);
        return {
          ...game.view(state, viewer),
          ids: faces.map((face) => faces.filter((other) => other < face).length),
        };
      },
    }));
    expect(play(spoilt)).toThrow(/the view tells/);
  });

  it('an event that says where the other card is', () => {
    const spoilt = spoil(mnemoTrial, (game) => ({
      play: (state, seat, move, at) => {
        const told = game.play(state, seat, move, at);
        const turned = move.kind === 'turnOver' ? move.card : -1;
        const face = state.cards[turned]?.face;
        const hint = state.cards.findIndex((card, index) => card.face === face && index !== turned);
        return isRefusal(told)
          ? told
          : { ...told, events: [...told.events, { kind: 'closed' as const, cards: [hint] }] };
      },
    }));
    expect(play(spoilt)).toThrow(/an event tells/);
  });

  it('a board that moves by what its cards are', () => {
    const { config } = mnemo.presets.find(({ id }) => id === 'earthquake') ?? {};
    const spoilt = spoil(mnemoTrial, (game) => ({
      presets: [{ id: 'spoilt', config: config as MnemoConfig }],
      timeout: (state, at) => {
        const told = game.timeout(state, at);
        const { phase, cards } = told.state;
        const down = cards.flatMap(({ finder }, index) => (finder === null ? [index] : []));
        const [one = 0] = down;
        const pair = down.find((index) => index !== one && cards[index]?.face === cards[one]?.face);
        const move: Movement = { kind: 'swap', cards: [one, pair ?? 0] };
        return phase.kind === 'moving'
          ? { ...told, state: { ...told.state, phase: { ...phase, move } } }
          : told;
      },
    }));
    expect(play(spoilt)).toThrow(/view tells/);
  });

  it('what somebody peeks at, in everyone’s view', () => {
    const { config } = mnemo.presets.find(({ id }) => id === 'minefield') ?? {};
    const spoilt = spoil(mnemoTrial, (game) => ({
      presets: [{ id: 'spoilt', config: config as MnemoConfig }],
      view: (state) => game.view(state, { seats: state.seats }),
    }));
    expect(play(spoilt)).toThrow(/view tells/);
  });

  it('a hand told before everyone has thrown', () => {
    const spoilt = spoil(knockoutTrial, (game) => ({
      play: (state, seat, move, at) => {
        const told = game.play(state, seat, move, at);
        const loud = { kind: 'thrown' as const, seat, hand: move.hand };
        return isRefusal(told) ? told : { ...told, events: [loud, ...told.events.slice(1)] };
      },
    }));
    expect(play(spoilt)).toThrow(/an event tells/);
  });

  it("everyone's hand in everyone's view", () => {
    const spoilt = spoil(knockoutTrial, (game) => ({
      view: (state) => game.view(state, { seats: state.seats }),
    }));
    expect(play(spoilt)).toThrow(/the view tells/);
  });

  it('who is incognito, in the view of somebody who isn’t', () => {
    const spoilt = spoil(incognitoTrial, (game) => ({
      view: (state, viewer) => ({ ...game.view(state, viewer), incognito: state.incognito }),
    }));
    expect(play(spoilt)).toThrow(/the view tells/);
  });

  it('the secret, for whoever is incognito', () => {
    const spoilt = spoil(incognitoTrial, (game) => ({
      view: (state, viewer) => ({
        ...game.view(state, viewer),
        cards: Object.fromEntries(viewer.seats.map((id) => [id, state.secret])),
      }),
    }));
    expect(play(spoilt)).toThrow(/the view tells/);
  });

  it('clues to choose from that depend on the secret', () => {
    const spoilt = spoil(incognitoTrial, (game) => ({
      presets: game.presets.slice(1),
      view: (state, viewer) => {
        const view = game.view(state, viewer);
        return view.phase.kind === 'clue'
          ? { ...view, phase: { ...view.phase, offer: [state.secret.slice(0, 1)] } }
          : view;
      },
    }));
    expect(play(spoilt)).toThrow(/the view tells/);
  });

  it('votes taken back when the one they were for leaves', () => {
    const spoilt = spoil(incognitoTrial, (game) => ({
      leave: (state, seat, at) => {
        const told = game.leave(state, seat, at);
        const { phase } = state;
        const kept =
          phase.kind === 'vote' && told.state.phase.kind === 'vote'
            ? Object.entries(phase.votes).filter(([id, vote]) => id !== seat && vote !== seat)
            : [];
        return kept.length > 0 && told.state.phase.kind === 'vote'
          ? {
              ...told,
              state: {
                ...told.state,
                phase: { ...told.state.phase, votes: Object.fromEntries(kept) },
              },
            }
          : told;
      },
    }));
    const votes = (): void => {
      for (let seed = 0; seed < 400; seed += 1) {
        const config = spoilt.game.presets[0]?.config;
        playThrough(spoilt, config, ['a', 'b', 'c', 'd', 'e'], testSeed(seed));
      }
    };
    expect(votes).toThrow(/view tells/);
  });

  it('a match that never ends', () => {
    expect(play({ ...mnemoTrial, bound: () => 10 } as AnyTrial)).toThrow(/hasn't ended/);
  });

  it('a state changed in place', () => {
    const spoilt = spoil(mnemoTrial, (game) => ({
      timeout: (state, at) => {
        state.round += 1;
        return game.timeout(state, at);
      },
    }));
    expect(play(spoilt)).toThrow(TypeError);
  });
});
