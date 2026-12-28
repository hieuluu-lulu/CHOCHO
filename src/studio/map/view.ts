import { zoomed, type PanZoom, type Size } from '../flows/usePanZoom';
import type { Point } from './marker';

/** A part of the country, in meters, from its north-western corner. */
export interface Rect {
  readonly x: number;
  readonly z: number;
  readonly width: number;
  readonly height: number;
}

/** What is on the map: the country, with the hills behind it and the sea that one can swim in. */
export const EXTENT = { minX: -324, minZ: -296, width: 760, height: 440 } as const;
/** Pixels to a meter in the picture of the whole country. */
export const OVERVIEW_SCALE = 4;
/** The most pixels to a meter that one can go near to. */
export const NEAREST = 48;
/** Room round what one goes to look at, in pixels. */
const MARGIN = 70;
/** At the sides there is a name below each sign, half of it on either side. */
const ASIDE = 100;
/** Nothing is looked at from closer by than this, unless one asks for it. */
const COMFORTABLE = 14;

/** A view of the map says where its north-western corner lies in the window, and how large it is. */
export type MapView = PanZoom;

/** Where a spot is on a map with so many pixels to a meter, from the corner of the map. */
export const onMap = ({ x, z }: Point, scale: number): { x: number; y: number } => ({
  x: (x - EXTENT.minX) * scale,
  y: (z - EXTENT.minZ) * scale,
});

/** What lies under a spot of the window. */
export const under = (view: MapView, x: number, y: number): Point => ({
  x: (x - view.x) / view.scale + EXTENT.minX,
  z: (y - view.y) / view.scale + EXTENT.minZ,
});

/** The part of the country that is seen. */
export const seenIn = (view: MapView, window: Size): Rect => ({
  ...under(view, 0, 0),
  width: window.width / view.scale,
  height: window.height / view.scale,
});

/** As small as the map gets: all of it is seen then. */
export const farthest = (window: Size): number =>
  Math.min(window.width / EXTENT.width, window.height / EXTENT.height);

/** Keeps the middle of the window over the map. */
export function kept(view: MapView, { width, height }: Size): MapView {
  const [wide, high] = [EXTENT.width * view.scale, EXTENT.height * view.scale];
  const clamp = (at: number, size: number, window: number): number =>
    size <= window ? (window - size) / 2 : Math.min(Math.max(at, window - size), 0);
  return { ...view, x: clamp(view.x, wide, width), y: clamp(view.y, high, height) };
}

/** Closer or farther by a factor, with what is under a spot of the window staying there. */
export function zoomedOn(view: MapView, by: number, x: number, y: number, window: Size): MapView {
  const least = farthest(window);
  const limit = (scale: number): number => Math.min(Math.max(scale, least), NEAREST);
  return kept(zoomed(view, by, x, y, limit), window);
}

export const wholeCountry = (window: Size): MapView =>
  kept({ x: 0, y: 0, scale: farthest(window) }, window);

/** Some spots, all of them, from as near as that goes, and with room round them. */
export function lookAt(
  spots: readonly Point[],
  window: Size,
  closest: number = COMFORTABLE,
): MapView {
  if (spots.length === 0) return wholeCountry(window);
  const [xs, zs] = [spots.map(({ x }) => x), spots.map(({ z }) => z)];
  const [west, east] = [Math.min(...xs), Math.max(...xs)];
  const [north, south] = [Math.min(...zs), Math.max(...zs)];
  const fits = Math.min(
    (window.width - ASIDE * 2) / Math.max(east - west, 1),
    (window.height - MARGIN * 2) / Math.max(south - north, 1),
  );
  const scale = Math.max(Math.min(fits, closest, NEAREST), farthest(window));
  const middle = onMap({ x: (west + east) / 2, z: (north + south) / 2 }, scale);
  return kept({ x: window.width / 2 - middle.x, y: window.height / 2 - middle.y, scale }, window);
}

/** Whether a spot is in the window, and not just at its edge. */
export function isSeen(view: MapView, spot: Point, { width, height }: Size): boolean {
  const { x, y } = onMap(spot, view.scale);
  const [left, top] = [x + view.x, y + view.y];
  const edge = MARGIN / 2;
  return left > edge && left < width - edge && top > edge && top < height - edge;
}

/** The longest round number of meters that takes no more than `room` pixels. */
export function roundLength(scale: number, room: number): number {
  const most = room / scale;
  const ten = 10 ** Math.floor(Math.log10(most));
  return ([5, 2, 1].find((each) => each * ten <= most) ?? 1) * ten;
}
