import type { WallFootprint } from './walls';

/** A side of a pond, by the compass direction it faces: north is -Z, east is +X. */
export type PondSide = 'north' | 'south' | 'east' | 'west';

/** The direction along each side, and the one from it into the pond. */
const AXES: Readonly<
  Record<PondSide, readonly [alongX: number, alongZ: number, inX: number, inZ: number]>
> = {
  north: [1, 0, 0, 1],
  south: [1, 0, 0, -1],
  west: [0, 1, 1, 0],
  east: [0, 1, -1, 0],
};

/**
 * A pond measured from one of its sides: `u` runs along that side from its middle, `v` from its
 * outer edge into the pond. Whatever is laid out this way works for a jetty on any side.
 */
export interface PondFrame {
  /** Length of the side, and how far the pond reaches in from it. */
  readonly width: number;
  readonly depth: number;
  /** A spot, in the pond's own coordinates. */
  spot(u: number, v: number): readonly [x: number, z: number];
  /** A rectangle, as a footprint in the pond's own coordinates. */
  rect(u0: number, u1: number, v0: number, v1: number): WallFootprint;
}

export function createPondFrame(sizeX: number, sizeZ: number, side: PondSide): PondFrame {
  const [alongX, alongZ, inX, inZ] = AXES[side];
  const [width, depth] = alongX === 1 ? [sizeX, sizeZ] : [sizeZ, sizeX];
  const spot = (u: number, v: number): readonly [number, number] => [
    alongX * u + inX * (v - depth / 2),
    alongZ * u + inZ * (v - depth / 2),
  ];
  return {
    width,
    depth,
    spot,
    rect(u0, u1, v0, v1) {
      const [x, z] = spot((u0 + u1) / 2, (v0 + v1) / 2);
      const [across, inwards] = [u1 - u0, v1 - v0];
      return {
        x,
        z,
        sizeX: alongX * across + Math.abs(inX) * inwards,
        sizeZ: alongZ * across + Math.abs(inZ) * inwards,
      };
    },
  };
}
