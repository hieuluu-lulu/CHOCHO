import type { CountryHouseFrame } from '../countryHouseFrame';

/** How near to the middle of the house the bay comes: the door and what hangs beside it are free. */
const CLEAR = 1.24;
const WIDEST = 3.1;

/** Gian chìa: the part of the front that steps forward to the edge of the veranda. */
export interface Bay {
  readonly width: number;
  /** Its middle and its inner side along X, for a bay towards +X. */
  readonly middle: number;
  readonly inner: number;
}

export function bayOf({ width }: CountryHouseFrame): Bay {
  const wide = Math.min(width / 2 - CLEAR, WIDEST);
  return { width: wide, middle: (width - wide) / 2, inner: width / 2 - wide };
}
