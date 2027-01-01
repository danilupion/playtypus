import type { AnyGame } from '@playtypus/engine/game';

import { incognito } from './incognito/incognito.js';
import { knockout } from './knockout/knockout.js';
import { mnemo } from './mnemo/mnemo.js';
import { zas } from './zas/zas.js';

/** Every game there is. The tests run on this list, so a game in it can't skip them. */
export const games: readonly AnyGame[] = [mnemo, knockout, zas, incognito];

export const gameById = (id: string): AnyGame | null =>
  games.find((game) => game.id === id) ?? null;
