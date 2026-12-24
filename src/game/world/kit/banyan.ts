import { PALETTE } from '../../../data/palette';
import type { PropBuilder } from '../WorldBuilder';
import { bough } from './bough';
import { tube, type Point } from './shapes';

/** Aerial roots: which limb each hangs from, how far along it, and where its end stays. */
const HANGING: readonly (readonly [limb: number, along: number, bottom: number])[] = [
  [0, 0.55, 2.45],
  [0, 0.85, 3.2],
  [1, 0.62, 2.7],
  [2, 0.5, 2.35],
  [2, 0.82, 3.05],
  [3, 0.66, 2.55],
];
/** Roots grown onto the trunk: the angle each starts at, in radians. */
const FUSED = [0.6, 2.7, 4.6];

/**
 * What makes a shade tree a cây đa: thin roots that hang from its limbs to just above head height,
 * and thick ones that have grown down along the trunk. `fork` is where the trunk divides, `limbs`
 * where its limbs end, `foot` the height the trunk stands on and `girth` its radius.
 */
export function addBanyanRoots(
  prop: PropBuilder,
  fork: Point,
  limbs: readonly Point[],
  foot: number,
  girth: number,
): void {
  for (const [limb, along, bottom] of HANGING) {
    const end = limbs[limb];
    if (!end) continue;
    const x = fork[0] + (end[0] - fork[0]) * along;
    const y = fork[1] + (end[1] - fork[1]) * along;
    const z = fork[2] + (end[2] - fork[2]) * along;
    // A strand that sways a little on its way down, and a shorter one beside it.
    const sway = 0.12 * (limb % 2 === 0 ? 1 : -1);
    prop.shape(tube([x, y, z], [x + sway, bottom, z - sway], 0.04, 5, 0.012), PALETTE.bark);
    const short = bottom + (y - bottom) * 0.4;
    prop.shape(tube([x, y, z], [x - sway, short, z + sway * 0.6], 0.03, 3, 0.012), PALETTE.bark);
  }

  for (const start of FUSED) {
    // Each climbs from the flare of the trunk to the fork, winding a little around it.
    const stations = [
      [girth + 0.04, foot, 0, 0.065],
      [girth - 0.01, (foot + fork[1]) / 2, 0.35, 0.055],
      [girth - 0.09, fork[1], 0.6, 0.04],
    ] as const;
    stations.slice(1).forEach(([toRadius, toY, toTurn, toGirth], index) => {
      const [fromRadius, fromY, fromTurn, fromGirth] = stations[index] ?? stations[0];
      const from: Point = [
        Math.cos(start + fromTurn) * fromRadius,
        fromY,
        Math.sin(start + fromTurn) * fromRadius,
      ];
      const to: Point = [
        Math.cos(start + toTurn) * toRadius,
        toY,
        Math.sin(start + toTurn) * toRadius,
      ];
      prop.sheet(bough([from, to], [fromGirth, toGirth], { sides: 6 }), PALETTE.bark);
    });
  }
}
