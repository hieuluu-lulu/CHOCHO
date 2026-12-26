import type { ColoredPart } from '../../../utils/mergeColoredParts';
import { BAMBOO_BED } from '../../world/kit/bambooBed';
import { TINT, box, lozenge, patch } from './decorParts';

/**
 * What lies on the bed, over its slats at y = 0, the pillow towards +X; and what lies on the floor
 * in the middle of the room. Each is a few flat layers of cloth, one a hair above the other.
 */
const { length: LONG, width: WIDE } = BAMBOO_BED;
/** A blanket is spread from the foot of the bed up to under the pillow. */
const SPREAD = { from: -LONG / 2 + 0.01, to: 0.42, top: 0.054 } as const;
/** Where the old one lies folded: the new one is thrown over it. */
const FOLD = { x: -LONG / 2 + 0.18, wide: 0.34, top: 0.132 } as const;
/** What lies on the floor is this long, along the room, and this wide. */
const RUG = { long: 2.1, wide: 1.35 } as const;

/** Chiếu hoa: a new mat with a green edge and flowers woven into it. */
export function flowerMatParts(): ColoredPart[] {
  const flowers = [-2, -1, 0, 1, 2].flatMap((along) =>
    [-1, 1].flatMap((side) => {
      const [x, z] = [along * 0.3, side * 0.17];
      const color = (along + side) % 2 === 0 ? TINT.bright : TINT.pink;
      return [
        lozenge(color, 0.15, 0.15, x, 0.036, z),
        lozenge(TINT.yellow, 0.06, 0.06, x, 0.039, z),
      ];
    }),
  );
  return [
    box(TINT.green, [LONG - 0.03, 0.012, WIDE - 0.03], 0, 0.024, 0),
    box('#F6E7B4', [LONG - 0.17, 0.012, WIDE - 0.15], 0, 0.028, 0),
    ...[-1, 1].map((end) => box(TINT.green, [0.03, 0.004, WIDE - 0.17], end * 0.78, 0.036, 0)),
    ...flowers,
  ];
}

/** A blanket spread over the bed, thrown over the folded one at its foot and turned down on top. */
function blanket(color: string, edge: string): ColoredPart[] {
  const { from, to } = SPREAD;
  return [
    box(color, [to - from, 0.035, WIDE - 0.02], (from + to) / 2, 0.034, 0),
    box(color, [FOLD.wide, 0.115, WIDE - 0.12], FOLD.x, 0.0745, 0),
    box(edge, [0.1, 0.045, WIDE - 0.02], to - 0.05, 0.04, 0),
  ];
}

/** Chăn kẻ ô: a blue blanket with white checks. */
export function checkedBlanketParts(): ColoredPart[] {
  const { from, to, top } = SPREAD;
  const beyond = FOLD.x + FOLD.wide / 2;
  const across = Array.from({ length: 6 }, (_, line) => beyond + 0.1 + line * 0.17);
  return [
    ...blanket(TINT.blue, TINT.white),
    ...[-0.28, -0.09, 0.09, 0.28].flatMap((z) => [
      box(TINT.white, [to - 0.1 - beyond, 0.004, 0.025], (beyond + to - 0.1) / 2, top, z),
      box(TINT.white, [FOLD.wide, 0.004, 0.025], FOLD.x, FOLD.top + 0.002, z),
    ]),
    ...across
      .filter((x) => x < to - 0.12)
      .map((x) => box(TINT.white, [0.025, 0.004, WIDE - 0.02], x, top, 0)),
    box(TINT.white, [0.025, 0.004, WIDE - 0.12], FOLD.x, FOLD.top + 0.002, 0),
    box(TINT.blue, [0.012, 0.03, WIDE - 0.02], from + 0.006, 0.02, 0),
  ];
}

/** Chăn con công: the red blanket with the peacock's tail on it, and peonies in its corners. */
export function peacockBlanketParts(): ColoredPart[] {
  const { to, top } = SPREAD;
  const beyond = FOLD.x + FOLD.wide / 2;
  const [middle, long] = [(beyond + to - 0.1) / 2, to - 0.1 - beyond];
  const peonies = [-1, 1].flatMap((end) =>
    [-1, 1].flatMap((side) => {
      const [x, z] = [middle + end * (long / 2 - 0.12), side * 0.27];
      return [
        patch('#F6A5B8', 0.07, x, top + 0.002, z),
        patch(TINT.yellow, 0.028, x, top + 0.005, z),
      ];
    }),
  );
  return [
    ...blanket(TINT.red, '#F6A5B8'),
    ...[-0.37, 0.37].map((z) => box(TINT.yellow, [long, 0.004, 0.028], middle, top, z)),
    box(TINT.yellow, [0.028, 0.004, WIDE - 0.02], beyond + 0.04, top, 0),
    box(TINT.yellow, [0.028, 0.004, WIDE - 0.02], to - 0.14, top, 0),
    patch('#1F8A7A', 0.23, middle, top, 0, 1.3),
    patch(TINT.yellow, 0.165, middle, top + 0.003, 0, 1.3),
    patch('#2C5FA8', 0.105, middle, top + 0.006, 0, 1.3),
    patch('#1F8A7A', 0.045, middle, top + 0.009, 0, 1.3),
    ...peonies,
    box(TINT.yellow, [FOLD.wide, 0.004, 0.028], FOLD.x, FOLD.top + 0.002, 0),
  ];
}

/** Chiếu cói: a sedge mat for whoever comes by to sit on, its ends bound in red. */
export function sedgeMatParts(): ColoredPart[] {
  const { long, wide } = RUG;
  return [
    box('#E3CF8E', [long, 0.012, wide], 0, 0.008, 0),
    ...[-1, 1].flatMap((end) => [
      box(TINT.bright, [0.09, 0.004, wide], end * (long / 2 - 0.05), 0.016, 0),
      box(TINT.green, [0.03, 0.004, wide], end * (long / 2 - 0.15), 0.016, 0),
    ]),
    ...[-0.45, -0.15, 0.15, 0.45].map((z) =>
      box('#C9B36F', [long - 0.4, 0.003, 0.02], 0, 0.0155, z),
    ),
  ];
}

/** Thảm đỏ: a red rug with a gilt frame, a medallion in its middle, and fringes at both ends. */
export function redRugParts(): ColoredPart[] {
  const { long, wide } = RUG;
  const [inner, top] = [long - 0.1, 0.02];
  return [
    box(TINT.cream, [long + 0.06, 0.008, wide - 0.05], 0, 0.006, 0),
    box('#B8322C', [inner, 0.016, wide], 0, 0.01, 0),
    ...[-1, 1].flatMap((side) => [
      box(TINT.gold, [inner - 0.2, 0.004, 0.035], 0, top, side * (wide / 2 - 0.11)),
      box(TINT.gold, [0.035, 0.004, wide - 0.185], side * (inner / 2 - 0.1), top, 0),
    ]),
    lozenge(TINT.gold, 1.14, 0.88, 0, top, 0),
    lozenge('#8E1F1F', 0.86, 0.66, 0, top + 0.003, 0),
    lozenge(TINT.cream, 0.36, 0.28, 0, top + 0.006, 0),
    ...[-1, 1].flatMap((end) =>
      [-1, 1].map((side) => lozenge(TINT.gold, 0.18, 0.18, end * 0.68, top, side * 0.38)),
    ),
  ];
}

/** Thảm thổ cẩm: a hand-woven rug of dark indigo, with bands and lozenges in every colour. */
export function brocadeRugParts(): ColoredPart[] {
  const { long, wide } = RUG;
  const top = 0.018;
  const bands = [
    [0.94, 0.1, TINT.bright],
    [0.82, 0.04, TINT.yellow],
    [0.74, 0.025, TINT.white],
    [0.62, 0.09, TINT.green],
    [0.5, 0.03, TINT.pink],
  ] as const;
  const row = [-3, -2, -1, 0, 1, 2, 3];
  return [
    box(TINT.white, [long + 0.08, 0.006, wide - 0.04], 0, 0.005, 0),
    box('#2B2F5E', [long, 0.014, wide], 0, 0.009, 0),
    ...bands.flatMap(([x, across, color]) =>
      [-1, 1].map((end) => box(color, [across, 0.004, wide], end * x, top, 0)),
    ),
    ...row.map((step) =>
      lozenge(step % 2 === 0 ? TINT.pink : TINT.yellow, 0.2, 0.3, step * 0.125, top, 0),
    ),
    ...row.map((step) => lozenge('#2B2F5E', 0.08, 0.12, step * 0.125, top + 0.003, 0)),
    ...[-1, 1].flatMap((side) =>
      row.map((step) =>
        lozenge(
          step % 2 === 0 ? TINT.white : TINT.bright,
          0.11,
          0.14,
          step * 0.125,
          top,
          side * 0.42,
        ),
      ),
    ),
  ];
}
