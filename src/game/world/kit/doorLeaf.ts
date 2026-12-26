import { PALETTE } from '../../../data/palette';
import type { PropBuilder } from '../WorldBuilder';
import { DOOR } from './countryHouseFrame';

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
