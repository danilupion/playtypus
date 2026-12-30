import { CODE_ALPHABET, CODE_LENGTH } from '@playtypus/protocol/codes';
import { randomInt } from 'node:crypto';

/** From the system's generator: a code is all it takes to get into a room. */
export const drawCode = (): string =>
  Array.from({ length: CODE_LENGTH }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join(
    '',
  );
