import type { AnyGame } from '@playtypus/engine/game';

import { knockout } from './knockout/knockout.js';
import { mnemo } from './mnemo/mnemo.js';

/** Every game there is. The tests run on this list, so a game in it can't skip them. */
export const games: readonly AnyGame[] = [mnemo, knockout];

export const gameById = (id: string): AnyGame | null =>
  games.find((game) => game.id === id) ?? null;
