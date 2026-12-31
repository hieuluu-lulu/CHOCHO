import { PALETTE } from '../../../data/palette';
import type { Offset, PropBuilder } from '../WorldBuilder';
import { BACK_DOOR, DOOR } from './countryHouseFrame';

/** The way in of a country house while its door is open: nobody sees farther than its frame. */
export const DOORWAY = { width: DOOR.width, height: DOOR.height, ahead: 0.115 } as const;
/** One leaf of the double door, hung on its side, a little in front of the door that is painted on. */
const LEAF = { width: DOOR.width / 2 - 0.01, height: DOOR.height - 0.04, depth: 0.05 } as const;

/**
 * A leaf of the front door that can swing: hung at the origin, it reaches towards +X, or towards -X
 * for the other `side`. It looks like the ones that `addCountryFront` shows shut.
 */
export function addDoorLeaf(prop: PropBuilder, side: 1 | -1): void {
  const middle = (side * LEAF.width) / 2;
  const { width, height, depth } = LEAF;
  prop.box(PALETTE.bark, width, height, depth, { x: middle }, 'wood');
  for (const face of [-1, 1]) {
    const z = face * (depth / 2 + 0.008);
    prop.box(PALETTE.wood, 0.5, 1, 0.02, { x: middle, y: 0.82, z }, 'wood');
    prop.box(PALETTE.wood, 0.5, 0.5, 0.02, { x: middle, y: 0.14, z }, 'wood');
    prop.box(PALETTE.gold, 0.05, 0.09, 0.03, {
      x: side * (width - 0.07),
      y: 0.92,
      z: face * (depth / 2 + 0.02),
    });
  }
}

/** The back door: planks of slightly different age, held together by two battens and a brace. */
const PLANKS = { count: 5, gap: 0.012, depth: 0.035, shades: ['#8A6242', '#7C5638', '#93694A'] };
const BATTEN = { high: 0.11, out: 0.028, lifts: [0.28, 1.52] } as const;

/**
 * Cánh cửa sau: the one leaf of a back door. Hung at the origin it reaches towards -X, its battens
 * to the front, and turns by `yaw` round its hinges.
 */
export function addPlankLeaf(
  prop: PropBuilder,
  { x = 0, y = 0, z = 0, yaw = 0 }: Offset = {},
): void {
  const width = BACK_DOOR.width - 0.06;
  const height = BACK_DOOR.height - BACK_DOOR.frame - 0.03;
  const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)];
  const at = (along: number, lift: number, out: number): Required<Offset> => ({
    x: x + along * cos + out * sin,
    y: y + lift,
    z: z - along * sin + out * cos,
    yaw,
  });
  const { count, gap, depth, shades } = PLANKS;
  const plank = width / count;
  for (let index = 0; index < count; index += 1) {
    const color = shades[index % shades.length] ?? PALETTE.wood;
    // The rain has eaten a little of some of them at the foot.
    const worn = 0.02 + (index % 3) * 0.012;
    const spot = at(-(index + 0.5) * plank, worn, 0);
    prop.box(color, plank - gap, height - worn, depth, spot, 'wood');
  }
  const face = -(depth + BATTEN.out) / 2;
  for (const lift of BATTEN.lifts)
    prop.box(PALETTE.woodDark, width - 0.06, BATTEN.high, BATTEN.out, at(-width / 2, lift, face));
  // A wooden latch, and the string to lift it by.
  prop.box(PALETTE.bark, 0.2, 0.05, 0.03, at(-width + 0.1, 0.98, face - 0.012));
  prop.box(PALETTE.bark, 0.2, 0.05, 0.03, at(-width + 0.1, 0.98, -face + 0.004));
}
