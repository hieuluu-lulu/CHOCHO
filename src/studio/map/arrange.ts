import { widthOf } from '../flows/words';
import type { Marker } from './marker';
import { onMap } from './view';

/** Sizes on the screen, in pixels. */
export const SIGN = 26;
export const LABEL = { size: 13, height: 20, padding: 7 } as const;
/** Two signs closer than this are one sign, with the number of what is behind it. */
export const APART = 33;
/** From so many pixels to a meter on, everything has its name written to it. */
const NAMED = 6;
const GAP = 3;

/** A sign on the map: one thing, or several that lie too close together to be told apart. */
export interface Mark {
  /** The one that is shown; it is the first of `all`. */
  readonly marker: Marker;
  readonly all: readonly Marker[];
  readonly x: number;
  readonly y: number;
}

/** A name on the map; `x` and `y` are its middle. */
export interface Label {
  readonly marker: Marker;
  readonly x: number;
  readonly y: number;
  readonly width: number;
}

export interface Taken {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

/** Places first, for everybody knows them, and flocks and crowds last. */
const RANK: Readonly<Record<Marker['layer'], number>> = {
  places: 0,
  people: 1,
  games: 2,
  jobs: 3,
  home: 4,
  dogs: 5,
  story: 6,
  keepsakes: 7,
  secrets: 8,
  courses: 9,
  tet: 10,
  animals: 11,
  crowd: 12,
};

/**
 * Which signs there are with so many pixels to a meter. What somebody is looking at is always the
 * one that is shown.
 */
export function marksOf(
  markers: readonly Marker[],
  scale: number,
  chosen: Marker | null = null,
): readonly Mark[] {
  const marks: { marker: Marker; all: Marker[]; x: number; y: number }[] = [];
  if (chosen) marks.push({ marker: chosen, all: [chosen], ...onMap(chosen, scale) });
  const inOrder = [...markers].sort((a, b) => RANK[a.layer] - RANK[b.layer]);
  for (const marker of inOrder) {
    if (marker.id === chosen?.id) continue;
    const { x, y } = onMap(marker, scale);
    const near = marks.find((mark) => Math.hypot(mark.x - x, mark.y - y) < APART);
    if (near) near.all.push(marker);
    else marks.push({ marker, all: [marker], x, y });
  }
  return marks;
}

const around = (x: number, y: number, width: number, height: number): Taken => ({
  left: x - width / 2,
  right: x + width / 2,
  top: y - height / 2,
  bottom: y + height / 2,
});

const overlap = (a: Taken, b: Taken): boolean =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/**
 * Writes names beside the signs, below them where that goes. A name that finds no room is left
 * out: it comes when one goes nearer. `taken` is where nothing may be written, and what is in
 * `named` gets its name however far off one is.
 */
export function labelsOf(
  marks: readonly Mark[],
  scale: number,
  first: Marker | null = null,
  taken: readonly Taken[] = [],
  named: ReadonlySet<Marker> = new Set(),
): readonly Label[] {
  const full: Taken[] = [...taken, ...marks.map(({ x, y }) => around(x, y, SIGN, SIGN))];
  const labels: Label[] = [];
  const weight = ({ marker }: Mark): number => (marker === first ? 2 : Number(named.has(marker)));
  const wanted = marks
    .filter((mark) => scale >= NAMED || mark.marker.layer === 'places' || weight(mark) > 0)
    .sort((a, b) => weight(b) - weight(a));
  const route = marks.filter(({ marker }) => named.has(marker)).map(({ x }) => x);
  const middle = (Math.min(...route) + Math.max(...route)) / 2;
  for (const { marker, x, y } of wanted) {
    const width = widthOf(marker.short ?? marker.name) * LABEL.size + LABEL.padding * 2;
    const down = (SIGN + LABEL.height) / 2 + GAP;
    // Rather to the right; but those on a route rather inwards, where the window does not end.
    const over = ((SIGN + width) / 2 + GAP) * (named.has(marker) && x > middle ? -1 : 1);
    const spots = [
      { x, y: y + down },
      { x: x + over, y },
      { x: x - over, y },
      { x, y: y - down },
      { x: x + over, y: y + SIGN / 2 },
      { x: x - over, y: y + SIGN / 2 },
      { x: x + over, y: y - SIGN / 2 },
      { x: x - over, y: y - SIGN / 2 },
    ];
    const free = spots.find((spot) => {
      const own = around(spot.x, spot.y, width, LABEL.height);
      return !full.some((other) => overlap(own, other));
    });
    const at = free ?? (marker === first ? spots[0] : undefined);
    if (!at) continue;
    full.push(around(at.x, at.y, width + GAP * 2, LABEL.height + GAP));
    labels.push({ marker, ...at, width });
  }
  return labels;
}
