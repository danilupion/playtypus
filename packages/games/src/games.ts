import type { AnyGame } from '@playtypus/engine/game';

import { doodle } from './doodle/doodle.js';
import { incognito } from './incognito/incognito.js';
import { knockout } from './knockout/knockout.js';
import { mnemo } from './mnemo/mnemo.js';
import { submarine } from './submarine/submarine.js';
import { zas } from './zas/zas.js';

/** Every game there is. The tests run on this list, so a game in it can't skip them. */
export const games: readonly AnyGame[] = [mnemo, knockout, zas, incognito, submarine, doodle];

export const gameById = (id: string): AnyGame | null =>
  games.find((game) => game.id === id) ?? null;
