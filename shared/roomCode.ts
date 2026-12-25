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

/**
 * A name fit to be shown to others: one line of letters, digits, marks and plain signs, none of
 * the invisible characters that turn text around. Empty if nothing is left of it.
 */
export function cleanName(text: string): string {
  const plain = text
    .normalize('NFC')
    .replace(/\s+/gu, ' ')
    .replace(/[^\p{L}\p{M}\p{N}\p{P}\p{S} ]/gu, '')
    .trim();
  // A letter with its marks, or a picture made of several, is cut off whole or not at all.
  const letters = Array.from(new Intl.Segmenter().segment(plain), ({ segment }) => segment);
  return letters.slice(0, NAME_LENGTH).join('').trim();
}
