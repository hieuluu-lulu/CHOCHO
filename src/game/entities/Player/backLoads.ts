import { TorusGeometry, type BufferGeometry } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PALETTE } from '../../../data/palette';
import type { ColoredPart } from '../../../utils/mergeColoredParts';
import { tube } from '../../world/kit/shapes';
import { turned } from '../Figure/figureShapes';

/** What a child carries on their back is bound to the upper body: up from the hips, back is +Z. */
const BEHIND = 0.35;
const FLOOR = -0.12;
/** The middle of the foot of the basket. */
export const BASKET_FOOT = [0, FLOOR, BEHIND] as const;
const CARDBOARD = '#C99A62';
const CARDBOARD_DARK = '#A97C48';
const TAPE = '#E9D8AE';
/** The box: how large it is, and how high its middle hangs. */
export const PARCEL = { width: 0.36, height: 0.3, depth: 0.25, y: 0.19, z: 0.33 } as const;

/** A box that a dog has had its way with is no longer quite a box, and hangs askew. */
export const CRUSHED = { wide: 1.06, high: 0.78, deep: 0.94, tilt: 0.2 } as const;

/** Two straps over the shoulders, that whatever is on the back hangs from. */
function straps(color: string): ColoredPart[] {
  return [-0.13, 0.13].flatMap((x) => [
    { geometry: tube([x, 0.27, 0.21], [x, 0.375, 0], 0.016, 5), color },
    { geometry: tube([x, 0.375, 0], [x, 0.18, -0.19], 0.016, 5), color },
    { geometry: tube([x, 0.18, -0.19], [x * 1.6, 0.03, 0], 0.016, 5), color },
  ]);
}

/**
 * Gùi: a tall woven basket, wider at its rim than at its foot. Its leaves are a shape of their own.
 * Only on somebody's back does it have straps.
 */
export function basketParts(strapped = true): ColoredPart[] {
  const band = (y: number, radius: number, thick = 0.012): ColoredPart => ({
    geometry: new TorusGeometry(radius, thick, 5, 18).rotateX(Math.PI / 2),
    color: PALETTE.bambooOld,
    y,
    z: BEHIND,
  });
  // The weave: staves from the foot to the rim, round a shell of straw.
  const staves = Array.from({ length: 12 }, (_, index): ColoredPart => {
    const angle = (index / 12) * Math.PI * 2;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    return {
      geometry: tube([cos * 0.114, FLOOR, sin * 0.114], [cos * 0.2, 0.31, sin * 0.2], 0.008, 4),
      color: index % 2 ? PALETTE.straw : PALETTE.strawShade,
      z: BEHIND,
    };
  });
  return [
    {
      geometry: turned(
        [
          [0, FLOOR],
          [0.11, FLOOR],
          [0.152, 0.09],
          [0.196, 0.31],
          [0.18, 0.31],
          [0.14, 0.09],
          [0.1, FLOOR + 0.02],
          [0, FLOOR + 0.02],
        ],
        18,
      ),
      color: PALETTE.straw,
      z: BEHIND,
    },
    band(FLOOR + 0.01, 0.116),
    band(0.02, 0.143, 0.008),
    band(0.16, 0.171, 0.008),
    band(0.31, 0.194, 0.016),
    ...staves,
    ...(strapped ? straps(PALETTE.strawShade) : []),
  ];
}

/**
 * What lies in the basket: a heap of shoots around its own foot, to be raised as it fills. As wide
 * as the basket is at its rim.
 */
export function leafParts(): ColoredPart[] {
  const heap = turned(
    [
      [0.17, 0],
      [0.15, 0.045],
      [0.08, 0.085],
      [0, 0.095],
    ],
    12,
  );
  const shoots = Array.from({ length: 16 }, (_, index): ColoredPart => {
    const angle = index * 2.4;
    const out = 0.03 + (index / 16) * 0.12;
    const [x, z] = [Math.cos(angle) * out, Math.sin(angle) * out];
    const foot = 0.085 - out * 0.45;
    return {
      geometry: tube([x, foot, z], [x * 1.35, foot + 0.05, z * 1.35], 0.022, 4, 0.002),
      color: index % 3 === 0 ? '#C6DB62' : index % 3 === 1 ? '#A9C94A' : PALETTE.leafLight,
    };
  });
  return [{ geometry: heap, color: PALETTE.leafLight }, ...shoots];
}
/** The foot of the heap, in an empty basket and in a full one. */
export const HEAP = { least: -0.06, most: 0.285, z: BEHIND } as const;

/** Thùng hàng: a box of cardboard with tape across it, a red mark and twine round it. */
export function parcelParts(strapped = true): ColoredPart[] {
  const { width, height, depth, y, z } = PARCEL;
  const slab = (w: number, h: number, d: number): BufferGeometry =>
    new RoundedBoxGeometry(w, h, d, 1, 0.008);
  const at = (dx: number, dy: number, dz: number) => ({ x: dx, y: y + dy, z: z + dz });
  return [
    { geometry: new RoundedBoxGeometry(width, height, depth, 2, 0.018), color: CARDBOARD, y, z },
    // The flaps on top, with a slit between them, and the tape over it and down the back.
    {
      geometry: slab(width - 0.02, 0.012, 0.012),
      color: CARDBOARD_DARK,
      ...at(0, height / 2, 0),
    },
    { geometry: slab(0.07, 0.01, depth + 0.012), color: TAPE, ...at(0, height / 2 + 0.002, 0) },
    { geometry: slab(0.07, 0.12, 0.012), color: TAPE, ...at(0, height / 2 - 0.055, depth / 2) },
    // Twine once round it, with a knot at the back.
    { geometry: slab(width + 0.012, 0.014, 0.014), color: '#7A5A35', ...at(0, -0.05, depth / 2) },
    ...[-1, 1].map((side) => ({
      geometry: slab(0.014, 0.014, depth + 0.012),
      color: '#7A5A35',
      ...at((side * width) / 2, -0.05, 0),
    })),
    { geometry: slab(0.05, 0.035, 0.03), color: '#7A5A35', ...at(0.02, -0.05, depth / 2 + 0.008) },
    // A label, and two arrows that say which way is up.
    { geometry: slab(0.1, 0.07, 0.01), color: PALETTE.wallWhite, ...at(-0.1, 0.02, depth / 2) },
    ...[0.085, 0.13].flatMap((x) => [
      { geometry: slab(0.012, 0.05, 0.01), color: PALETTE.paperRed, ...at(x, 0.01, depth / 2) },
      {
        geometry: slab(0.028, 0.028, 0.01).rotateZ(Math.PI / 4),
        color: PALETTE.paperRed,
        ...at(x, 0.036, depth / 2),
      },
    ]),
    ...(strapped ? straps('#5B6B7C') : []),
  ];
}
