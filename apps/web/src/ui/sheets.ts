import type { DeckId } from '@playtypus/pictures/decks';
import type { StaticImageData } from 'next/image';

import animals from '@playtypus/pictures/sprites/animals.svg';
import clocks from '@playtypus/pictures/sprites/clocks.svg';
import clueSheet from '@playtypus/pictures/sprites/clues.svg';
import fantasy from '@playtypus/pictures/sprites/fantasy.svg';
import food from '@playtypus/pictures/sprites/food.svg';
import signSheet from '@playtypus/pictures/sprites/signs.svg';

// The build gives each a name of its own, so browsers keep them for good.
const sheets = { animals, clocks, fantasy, food } as unknown as Readonly<
  Record<DeckId, StaticImageData>
>;

export const sheetOf = (deck: string): string => sheets[deck as DeckId]?.src ?? '';
export const signSheetUrl = (signSheet as unknown as StaticImageData).src;
export const clueSheetUrl = (clueSheet as unknown as StaticImageData).src;
