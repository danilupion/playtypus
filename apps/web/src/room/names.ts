import { type Locale } from '@playtypus/i18n/catalog';
import { roomName } from '@playtypus/i18n/room-names';

export const nameOfRoom = (locale: Locale, name: readonly [number, number]): string =>
  roomName(locale, name);

/** In two halves, which is how people read it aloud. */
export const spokenCode = (code: string): string => `${code.slice(0, 3)} ${code.slice(3)}`;

/** How big a room's name can be: by its longest word, which never breaks. */
export const longestWord = (name: string): number =>
  Math.max(...name.split(' ').map((word) => word.length));
