import type { BufferGeometry } from 'three';
import { Facets } from '../../world/kit/facets';
import { loft } from '../../world/kit/loft';
import type { Point } from '../../world/kit/shapes';
import {
  ball,
  belly,
  COVER,
  eye,
  feather,
  limb,
  pelts,
  smoothHull,
  type Pelt,
  type Section,
} from '../Fauna/animalShapes';

export const DOWN = '#FFCB3D';
export const DUCK_DOWN = '#FFD85A';
export const HORN = '#F0A23C';
export const ORANGE = '#F28C34';
export const EYE = '#1C1512';
export const FEATHERED = { cover: COVER.feathers } as const;
export const DOWNY = { cover: COVER.quills } as const;

/** A shape of down: soft, and never quite round. */
export function downy(sections: readonly Section[], sides = 10): BufferGeometry {
  return belly(smoothHull(sections, 3, { sides }), 0.72);
}

/** Tufts of down that stand out of the outline. */
export function tufts(
  spots: readonly (readonly [at: Point, to: Point])[],
  wide: number,
): BufferGeometry {
  const facets = new Facets();
  for (const [at, to] of spots) feather(facets, at, to, [wide, 0, 0], [0, 0.6, 0.8], 0.45);
  return facets.build();
}

/** Both eyes, large for so small a head. */
export const eyes = (at: Point, size: number): Pelt[] =>
  [-1, 1].flatMap((side) => eye(side, at, size, EYE));

/** The lids over them, for whoever blinks or sleeps. */
export function birdLids([x, y, z]: Point, size: number, color: string): BufferGeometry {
  return pelts(
    [-1, 1].map((side) => ({
      geometry: ball(size * 0.95, size * 1.2, size * 1.2, 8, 6),
      color,
      cover: COVER.quills,
      x: side * x,
      y,
      z,
    })),
  );
}

/** A little wing that is no use yet; both are the same one, leaning out to either side. */
export function stub(long: number, wide: number, color: string): BufferGeometry {
  return pelts([
    {
      geometry: loft(
        [
          { at: [0, 0, -long * 0.25], wide: 0, up: 0 },
          { at: [0, 0, 0], wide: wide * 0.22, up: wide * 0.8 },
          { at: [0, -wide * 0.1, long * 0.4], wide: wide * 0.2, up: wide },
          { at: [0, -wide * 0.25, long * 0.8], wide: wide * 0.1, up: wide * 0.55 },
          { at: [0, -wide * 0.35, long], wide: 0, up: 0 },
        ],
        { sides: 8 },
      ),
      color,
      ...DOWNY,
    },
  ]);
}

/** A thin leg with toes, or with a web between them, from its joint to the ground. */
export function foot(high: number, thick: number, color: string, web: number): BufferGeometry {
  const shank = limb(
    [
      [0, high * 0.18, 0, thick * 1.9, thick * 2.1],
      [0, -high * 0.2, 0, thick, thick * 1.1],
      [0, -high * 0.94, 0, thick * 0.85, thick * 0.95],
    ],
    5,
  );
  if (web > 0) {
    const skin = new Facets();
    const [heel, middle]: readonly [Point, Point] = [
      [0, -high * 0.8, web * 0.25],
      [0, -high * 0.98, -web],
    ];
    for (const way of [-1, 1])
      for (const side of [-1, 1])
        skin.triangle(heel, middle, [side * web * 0.62, -high, -web * 0.78], [0, -high - way, 0]);
    return pelts([
      { geometry: shank, color },
      { geometry: skin.build(), color },
    ]);
  }
  const toes = [0.55, 0, -0.55, Math.PI].map((turn): Pelt => {
    const reach = high * (turn === Math.PI ? 0.3 : 0.52);
    return {
      geometry: loft(
        [
          { at: [0, -high * 0.95, 0], wide: thick * 0.95, up: thick * 0.95 },
          {
            at: [Math.sin(turn) * reach, -high, -Math.cos(turn) * reach],
            wide: thick * 0.5,
            up: thick * 0.5,
          },
        ],
        { sides: 4 },
      ),
      color,
    };
  });
  return pelts([{ geometry: shank, color }, ...toes]);
}

export const both = (x: number, y: number, z: number): readonly Point[] => [
  [-x, y, z],
  [x, y, z],
];
