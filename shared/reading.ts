/** Small helpers to read what came over the wire, where nothing can be taken for granted. */

export type Fields = Readonly<Record<string, unknown>>;

export const isFields = (value: unknown): value is Fields =>
  typeof value === 'object' && value !== null;

/** A whole number from 0 on, and less than `below`. */
export const isWhole = (value: unknown, below: number): value is number =>
  Number.isInteger(value) && (value as number) >= 0 && (value as number) < below;

/** The one of `all` that was meant; undefined for anything else. */
export const oneOf = <T extends string>(all: readonly T[], value: unknown): T | undefined =>
  all.find((one) => one === value);

/** Every one of a list, read by `read`; null if it is no list, or one of them is nothing. */
export function readAll<T>(sent: unknown, read: (one: unknown) => T | null): readonly T[] | null {
  if (!Array.isArray(sent)) return null;
  const known = sent.map(read).filter((one) => one !== null);
  return known.length === sent.length ? known : null;
}
