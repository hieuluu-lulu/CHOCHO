import { hashString } from '../../../utils/hashString';

/**
 * A random seed for whatever stands at a spot or fills a footprint, so that no two of a kind look
 * alike while each looks the same on every visit. Measures are in meters and rounded to the
 * centimeter.
 */
export function seedAt(...measures: readonly number[]): number {
  return hashString(measures.map((measure) => Math.round(measure * 100)).join(':'));
}
