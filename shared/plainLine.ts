/**
 * What somebody typed, fit to be shown to others: one line of letters, digits, marks and plain
 * signs, none of the invisible characters that turn text around, and no letter under a heap of
 * marks. At most `length` characters, as people count them. Empty if nothing is left of it.
 */
export function plainLine(text: string, length: number): string {
  const plain = text
    .normalize('NFC')
    .replace(/\s+/gu, ' ')
    .replace(/[^\p{L}\p{M}\p{N}\p{P}\p{S} ]/gu, '')
    .replace(/(\p{M}{3})\p{M}+/gu, '$1')
    .trim();
  // A letter with its marks, or a picture made of several, is cut off whole or not at all.
  const letters = Array.from(new Intl.Segmenter().segment(plain), ({ segment }) => segment);
  return letters.slice(0, length).join('').trim();
}
