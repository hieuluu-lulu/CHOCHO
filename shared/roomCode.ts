import { plainLine } from './plainLine.ts';

/** Codes are read aloud and typed: nothing in them can be taken for something else. */
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 5;
/** Characters of a name, as people count them. */
export const NAME_LENGTH = 12;

/** A new code. `pick` gives a whole number from 0 up to, not including, its argument. */
export function createCode(pick: (below: number) => number): string {
  return Array.from({ length: CODE_LENGTH }, () =>
    CODE_ALPHABET.charAt(pick(CODE_ALPHABET.length)),
  ).join('');
}

/**
 * What somebody typed, as a code: small letters, spaces and dashes are forgiven. Null if it
 * cannot be one.
 */
export function readCode(text: string): string | null {
  const code = text.toUpperCase().replace(/[\s-]/g, '');
  if (code.length !== CODE_LENGTH) return null;
  return Array.from(code).every((letter) => CODE_ALPHABET.includes(letter)) ? code : null;
}

/** A name fit to be shown to others. Empty if nothing is left of it. */
export function cleanName(text: string): string {
  return plainLine(text, NAME_LENGTH);
}
