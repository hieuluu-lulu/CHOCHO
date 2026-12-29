import type { Marker, Point } from './marker';
import { meters, number } from './marker';
import { MARKERS } from './markers';
import { EXTENT } from './view';

/** What the address says is looked at on the map. */
export type Sight =
  | { readonly kind: 'marker'; readonly id: string }
  | { readonly kind: 'flow'; readonly id: string }
  | { readonly kind: 'spot'; readonly at: Point }
  | { readonly kind: 'nothing' };

const FLOW = 'flow.';
const SPOT = /^(-?\d+(?:\.\d+)?)_(-?\d+(?:\.\d+)?)$/;

/** A spot on open ground, as it stands in the address and in the reviews: to half a meter. */
export function spotItem({ x, z }: Point): string {
  // No "-0".
  const half = (value: number): string => String(Math.round(value * 2) / 2 + 0);
  return `${half(x)}_${half(z)}`;
}

export const flowItem = (flow: string): string => `${FLOW}${flow}`;

export function readSight(item: string | null): Sight {
  if (item === null) return { kind: 'nothing' };
  if (item.startsWith(FLOW)) return { kind: 'flow', id: item.slice(FLOW.length) };
  const [, x, z] = SPOT.exec(item) ?? [];
  if (x === undefined || z === undefined) return { kind: 'marker', id: item };
  const at = { x: Number(x), z: Number(z) };
  return isOnMap(at) ? { kind: 'spot', at } : { kind: 'nothing' };
}

export const isOnMap = ({ x, z }: Point): boolean =>
  x >= EXTENT.minX &&
  x <= EXTENT.minX + EXTENT.width &&
  z >= EXTENT.minZ &&
  z <= EXTENT.minZ + EXTENT.height;

export const between = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.z - b.z);

/** What is nearest to a spot, the nearest first. */
export function nearestTo(at: Point, count: number, layer?: Marker['layer']): readonly Marker[] {
  return MARKERS.filter((marker) => layer === undefined || marker.layer === layer)
    .sort((a, b) => between(a, at) - between(b, at))
    .slice(0, count);
}

const WINDS = ['bắc', 'đông bắc', 'đông', 'đông nam', 'nam', 'tây nam', 'tây', 'tây bắc'] as const;

/** Where a spot is, in words: "cách Chợ Xóm Quẹo 12 m về phía đông bắc". */
export function whereabouts(at: Point): string {
  const [place] = nearestTo(at, 1, 'places');
  if (!place) return '';
  const away = between(place, at);
  if (away < (place.radius ?? 3)) return `ngay ${place.name}`;
  const turn = Math.atan2(at.x - place.x, place.z - at.z) / (Math.PI / 4);
  const wind = WINDS[(Math.round(turn) + 8) % 8] ?? WINDS[0];
  return `cách ${place.name} ${meters(Math.round(away))} về phía ${wind}`;
}

/** The numbers by which whoever builds the game finds a spot. */
export const coordinates = ({ x, z }: Point): string => `x ${number(x)} · z ${number(z)}`;
