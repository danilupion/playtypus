import { chacha20 } from '@noble/ciphers/chacha.js';
import { z } from 'zod';

/**
 * Chance, as a value. A match keeps this on the server: with it, anyone could deal the board again. The generator is
 * ChaCha20's keystream, so what's been seen says nothing about what's left (ADR-0002).
 */
export const randomStateSchema = z.object({
  /** 256 bits, in hexadecimal, from the system's own generator. */
  seed: z.string().regex(/^[0-9a-f]{64}$/),
  /** How many 32-bit words have been taken. */
  used: z.number().int().min(0),
});
export type RandomState = z.infer<typeof randomStateSchema>;

export interface Random {
  /** A whole number from `min` to `max`, both included. */
  int: (min: number, max: number) => number;
  /** One of a list that isn't empty. */
  pick: <T>(items: readonly T[]) => T;
  /** The same list, in another order. */
  shuffle: <T>(items: readonly T[]) => T[];
}

const WORDS = 16;
const UINT32 = 2 ** 32;
const nonce = new Uint8Array(12);

const bytes = (hex: string): Uint8Array =>
  Uint8Array.from({ length: hex.length / 2 }, (_, index) =>
    Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16),
  );

/** Continues from a state. `state()` is where it has got to, to be saved. */
export const openRandom = (from: RandomState): Random & { state: () => RandomState } => {
  const key = bytes(from.seed);
  let { used } = from;
  let block = -1;
  let words = new DataView(new ArrayBuffer(WORDS * 4));

  const word = (): number => {
    const wanted = Math.floor(used / WORDS);
    if (wanted !== block) {
      block = wanted;
      const stream = chacha20(key, nonce, new Uint8Array(WORDS * 4), undefined, block);
      words = new DataView(stream.buffer, stream.byteOffset, stream.byteLength);
    }
    const value = words.getUint32((used % WORDS) * 4, true);
    used += 1;
    return value;
  };

  const int = (min: number, max: number): number => {
    const size = max - min + 1;
    if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || size < 1 || size > UINT32) {
      throw new RangeError(`Not a range of whole numbers: ${min} to ${max}`);
    }
    // The last, incomplete run of `size` values would make some results likelier: draw again.
    const limit = UINT32 - (UINT32 % size);
    let value = word();
    while (value >= limit) {
      value = word();
    }
    return min + (value % size);
  };

  const pick = <T>(items: readonly T[]): T => {
    if (items.length === 0) {
      throw new RangeError('Nothing to pick from');
    }
    return items[int(0, items.length - 1)] as T;
  };

  const shuffle = <T>(items: readonly T[]): T[] => {
    const left = [...items];
    return items.map(() => left.splice(int(0, left.length - 1), 1)[0] as T);
  };

  return { int, pick, shuffle, state: () => ({ seed: from.seed, used }) };
};

/** A seed for tests and demos, from a number: anyone can guess it. */
export const testSeed = (number: number): RandomState => ({
  seed: number.toString(16).padStart(64, '0'),
  used: 0,
});
