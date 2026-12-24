import { Facets } from '../../world/kit/facets';
import { loft, shaded } from '../../world/kit/loft';
import type { Point } from '../../world/kit/shapes';
import { COVER, feather, type Pelt } from './animalShapes';

interface Plumage {
  readonly color: string;
  /** The long feathers at the end. */
  readonly tip: string;
}

/**
 * The right wing spread out along +X, its leading edge towards -Z: rounded coverts over a row of
 * long feathers. The left one is the same wing turned over.
 */
export function spreadWing(
  length: number,
  width: number,
  { color, tip, quills }: Plumage & { readonly quills: number },
): Pelt[] {
  const arm = loft(
    [
      { at: [-0.02 * length, 0, 0], wide: 0, up: 0 },
      { at: [0.1 * length, 0, 0], wide: width * 0.34, up: width * 0.09 },
      { at: [0.42 * length, 0, -width * 0.03], wide: width * 0.36, up: width * 0.075 },
      { at: [0.7 * length, 0, -width * 0.04], wide: width * 0.24, up: width * 0.045 },
      { at: [0.94 * length, 0, width * 0.06], wide: 0, up: 0 },
    ],
    { sides: 8 },
  );
  const [near, far] = [new Facets(), new Facets()];
  for (let index = 0; index < quills; index += 1) {
    const share = index / (quills - 1);
    // Those near the body point back, those at the tip point outwards.
    const angle = 1.45 - share * share * 1.15;
    const reach = width * (0.62 + share * 0.42);
    const quill: Point = [length * (0.08 + share * 0.72), 0, 0];
    const end: Point = [
      quill[0] + Math.cos(angle) * reach,
      -0.004,
      quill[2] + Math.sin(angle) * reach,
    ];
    const half = width * 0.13;
    const wide: Point = [Math.sin(angle) * half, 0, -Math.cos(angle) * half];
    feather(share > 0.55 ? far : near, quill, end, wide, [0, 1, 0], 0.72);
  }
  return [
    { geometry: arm, color, cover: COVER.feathers, feathers: [6, 9] },
    { geometry: near.build(), color, cover: COVER.quills },
    { geometry: far.build(), color: tip, cover: COVER.quills },
  ];
}

/** Where a folded wing lies on the right side: `[x, y, z, thickness, up, down]` from front to back. */
export type Fold = readonly [number, number, number, number, number, number];

/**
 * Both wings folded: shields of small feathers that follow the sides of the body, and the long
 * feathers that come out from under them towards the tail.
 */
export function foldedWings(
  folds: readonly Fold[],
  {
    color,
    tip,
    root,
    end,
    broad,
    lean = 0.4,
  }: Plumage & {
    /** Where the long feathers start and end, on the right side, and how wide each is. */
    readonly root: Point;
    readonly end: Point;
    readonly broad: number;
    /** How much the upper edge leans in over the back. */
    readonly lean?: number;
  },
): Pelt[] {
  return [-1, 1].flatMap((side): Pelt[] => {
    const shield = loft(
      folds.map(([x, y, z, thick, up, down]) => ({
        at: [side * x, y, z] as Point,
        wide: thick,
        up,
        down,
      })),
      { sides: 10, up: [-side * lean, 1, 0] },
    );
    const long = new Facets();
    for (let index = 0; index < 5; index += 1) {
      // The lowest is the longest; each lies a little farther out than the one above it.
      const rise = index * broad * 0.72;
      const out = side * (root[0] - index * 0.0035 - rise * lean);
      feather(
        long,
        [out, root[1] + rise, root[2] - index * 0.004],
        [
          side * (end[0] - index * 0.002),
          end[1] + rise * 0.45,
          root[2] + (end[2] - root[2]) * (1 - index * 0.11),
        ],
        [-side * broad * lean * 0.5, broad * 0.5, 0],
        [side, 0, 0],
        0.7,
      );
    }
    return [
      {
        // Shaded along its lower edge, where it stands off the body.
        geometry: shaded(shield, (_, normal) => 0.98 + Math.min(normal.y, 0.2) * 0.22),
        color,
        cover: COVER.feathers,
        feathers: [8, 13],
      },
      { geometry: long.build(), color: tip, cover: COVER.quills },
    ];
  });
}
