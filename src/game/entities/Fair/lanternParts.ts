import { SphereGeometry, type BufferGeometry } from 'three';
import type { ColoredPart } from '../../../utils/mergeColoredParts';
import { ellipsoid } from '../../../utils/ellipsoid';
import { tube, turned, type Point } from '../../world/kit/shapes';

/**
 * What a lantern is put together from, in the order in which it is: whoever makes one sees each of
 * these come onto it, piece by piece. The candle is in the middle, at the origin; it looks along -Z.
 */
export interface LanternLayers {
  /** Khung tre: the ribs, tied together. */
  readonly frame: readonly ColoredPart[];
  /** Giấy kiếng over them. */
  readonly paper: readonly ColoredPart[];
  /** Eyes and scales, and whatever else is painted or glued onto it. */
  readonly paint: readonly ColoredPart[];
  /** Tassels, and the thread it hangs from. */
  readonly tassels: readonly ColoredPart[];
  /** How far above the candle the thread is tied to it. */
  readonly top: number;
  /** How far below the candle it ends, without tassels: so high it stands on a mat. */
  readonly foot: number;
}

const { cos, sin, PI } = Math;

/** A small lump of paint or paper. */
export const dab = (x: number, y = x, z = x, detail = 1): BufferGeometry =>
  ellipsoid(x, y, z, detail);

/** Tua: a tassel of cut paper that hangs from here, in two colours. */
export function tassel(
  [x, y, z]: Point,
  length: number,
  colors: readonly [string, string],
): ColoredPart[] {
  const [head, hair] = colors;
  const wide = length * 0.2;
  const strands = Array.from({ length: 6 }, (_, index): ColoredPart => {
    const angle = (index / 6) * PI * 2;
    const [dx, dz] = [cos(angle) * wide, sin(angle) * wide];
    return {
      geometry: tube(
        [x + dx * 0.4, y - length * 0.3, z + dz * 0.4],
        [x + dx, y - length * (index % 2 === 0 ? 1 : 0.9), z + dz],
        wide * 0.3,
        3,
        wide * 0.42,
      ),
      color: index % 2 === 0 ? hair : head,
    };
  });
  return [
    { geometry: tube([x, y + 0.012, z], [x, y - length * 0.2, z], 0.003, 3), color: head },
    { geometry: new SphereGeometry(wide * 0.72, 7, 5), color: head, x, y: y - length * 0.2, z },
    {
      geometry: turned(
        [
          [wide * 0.85, -length * 0.62],
          [wide * 0.62, -length * 0.36],
          [wide * 0.2, -length * 0.24],
        ],
        8,
      ),
      color: hair,
      ...{ x, y, z },
    },
    ...strands,
  ];
}
