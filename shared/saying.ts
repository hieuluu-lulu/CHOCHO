import { plainLine } from './plainLine.ts';

/** The longest thing that somebody says at once, in characters as people count them. */
export const SAYING_LENGTH = 80;

/**
 * Things said in a second, and at once: nobody types faster, and nobody is talked over by a
 * machine. The server lets no more through.
 */
export const SAYINGS = { rate: 0.5, burst: 4 } as const;

/** What somebody typed to their friends, as it is passed on. Empty if nothing is left of it. */
export function cleanSaying(text: string): string {
  return plainLine(text, SAYING_LENGTH);
}
