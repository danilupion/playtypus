import { z } from 'zod';

/** Digits and letters without vowels, so that no word comes out, nor what looks like something else: 0, O, 1, I, L. */
export const CODE_ALPHABET = '23456789BCDFGHJKMNPQRSTVWXYZ';
export const CODE_LENGTH = 6;

/** A room's code however it was typed: in small letters, with spaces or a hyphen. Null if it can't be one. */
export const readCode = (typed: string): string | null => {
  const code = typed.toUpperCase().replaceAll(/[\s-]/g, '');
  return code.length === CODE_LENGTH && code.split('').every((each) => CODE_ALPHABET.includes(each))
    ? code
    : null;
};

export const codeSchema = z.string().refine((code) => readCode(code) === code);
