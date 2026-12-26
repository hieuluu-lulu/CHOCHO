import { PALETTE } from '../../../data/palette';
import type { Offset, WorldBuilder } from '../WorldBuilder';
import { VERANDA_FLOOR } from './countryHouseFrame';
import { DADO, LIMEWASH } from './roomPaint';

/** How thick a wall is that only divides one room from the next, and how wide and high its doors are. */
export const PARTITION = 0.12;
export const INNER_DOOR = { width: 1.16, height: 2.06, frame: 0.08 } as const;
/** The skirting along its foot. */
const SKIRTING = { height: 0.12, out: 0.016 } as const;
const CURTAINS = ['#4E8F86', '#C9563C'] as const;

export interface PartitionOptions extends Offset {
  /** From end to end along X, and how high it is over the ground. */
  readonly width: number;
  readonly height: number;
  /** Where along it, from its middle, there is a doorway. */
  readonly doors?: readonly number[];
}

/**
 * Tường ngăn: a painted wall between two rooms, as it is seen from either of them, with framed
 * doorways in it. A short curtain hangs in each, tied back to one side.
 */
export function addPartition(
  world: WorldBuilder,
  { width, height, doors = [], ...origin }: PartitionOptions,
): void {
  world.place(origin, (prop) => {
    const floor = VERANDA_FLOOR;
    const half = INNER_DOOR.width / 2;
    const edges = [
      -width / 2,
      ...[...doors].sort((one, other) => one - other).flatMap((x) => [x - half, x + half]),
      width / 2,
    ];
    for (let index = 0; index + 1 < edges.length; index += 2) {
      const [from = 0, to = 0] = [edges[index], edges[index + 1]];
      const [x, wide] = [(from + to) / 2, to - from];
      if (wide <= 0) continue;
      prop.solidBox(wide, height, PARTITION, { x });
      prop.box(DADO.color, wide, DADO.height, PARTITION, { x }, 'plaster');
      prop.box(LIMEWASH, wide, height - DADO.height, PARTITION, { x, y: DADO.height }, 'plaster');
      const deep = PARTITION + SKIRTING.out * 2;
      prop.box(PALETTE.woodDark, wide, SKIRTING.height, deep, { x, y: floor });
    }
    const lintel = floor + INNER_DOOR.height;
    const { frame } = INNER_DOOR;
    const deep = PARTITION + 0.05;
    doors.forEach((x, index) => {
      prop.solidBox(half * 2, height - lintel, PARTITION, { x, y: lintel });
      prop.box(LIMEWASH, half * 2, height - lintel, PARTITION, { x, y: lintel }, 'plaster');
      for (const side of [-1, 1]) {
        const at = { x: x + side * (half - frame / 2), y: floor };
        prop.box(PALETTE.woodDark, frame, INNER_DOOR.height, deep, at, 'wood');
      }
      const beam = { x, y: lintel - frame };
      prop.box(PALETTE.woodDark, half * 2 + 0.1, frame + 0.02, deep, beam, 'wood');
      // The cloth: gathered at the side of the wall, and a valance under the lintel.
      const cloth = CURTAINS[index % CURTAINS.length] ?? CURTAINS[0];
      const aside = x + (half - frame - 0.05) * (x < 0 ? -1 : 1);
      prop.box(cloth, half * 2 - frame * 2, 0.2, 0.03, { x, y: lintel - frame - 0.2 });
      prop.box(cloth, 0.11, 0.72, 0.05, { x: aside, y: lintel - frame - 0.86 });
      prop.box(PALETTE.gold, 0.13, 0.05, 0.065, { x: aside, y: lintel - frame - 0.88 });
      prop.box(cloth, 0.15, 0.34, 0.055, { x: aside, y: lintel - frame - 1.2 });
    });
  });
}
