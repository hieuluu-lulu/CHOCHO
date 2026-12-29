import { MARKERS } from '../map/markers';
import type { FlowNode } from './flow';

type Spots = Pick<FlowNode, 'place' | 'also'>;

/** Every place of the map whose id begins like this, for a step that can be taken at any of them. */
export function anyOf(begins: string): Spots {
  const [place, ...also] = MARKERS.filter(({ id }) => id.startsWith(begins)).map(({ id }) => id);
  return place === undefined ? {} : { place, also };
}

/** Some places, told one by one. */
export const eachOf = (place: string, ...also: readonly string[]): Spots => ({ place, also });

/** The same for a step that asks for so many of them; nothing if a few will do, whichever. */
export function allOf(begins: string, count: number): Spots {
  const spots = anyOf(begins);
  return count > ((spots.also?.length ?? 0) + 1) / 2 ? spots : {};
}
