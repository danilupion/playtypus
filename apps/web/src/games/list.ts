import type { Messages } from '@playtypus/i18n/catalog';

import type { GameUi } from './game-ui';

import { doodleUi } from './doodle/ui';
import { incognitoUi } from './incognito/ui';
import { knockoutUi } from './knockout/ui';
import { mnemoUi } from './mnemo/ui';
import { submarineUi } from './submarine/ui';
import { zasUi } from './zas/ui';

export type GameId = keyof Messages['games'];

/** Every game there are screens for. The server's list is `packages/games`. */
const screens: Readonly<Record<GameId, GameUi>> = {
  mnemo: mnemoUi,
  knockout: knockoutUi,
  zas: zasUi,
  incognito: incognitoUi,
  submarine: submarineUi,
  doodle: doodleUi,
};

export const gameIds = Object.keys(screens) as GameId[];

export const isGame = (id: string): id is GameId => id in screens;
export const gameUi = (id: string): GameUi => screens[isGame(id) ? id : 'mnemo'];
