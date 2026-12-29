import { PATCH_COUNT, type PlotId } from '../../../data/farm';
import type { Spot } from '../../navigation/Spot';
import type { FarmPatches } from '../../pastimes/Farming';
import type { NameBoardPlace } from '../../pastimes/HomePlaces';
import type { Bounds } from '../../physics/CollisionWorld';
import { OWN_GARDEN_BED } from '../countryside/gardenLayout';
import { FACING } from './layout';

/** From one patch to the next in the paddy and at the foot of the tea hill. */
const RICE = { x: 5.4, z: -54.45, apart: [2.1, 2] } as const;
const TEA = { x: 168.05, z: -67.6, apart: [1.45, 1.5] } as const;
/** The board hangs this high over the ground, by its lower edge. */
const BOARD = 0.62;

/** Two rows of three. */
function rows({ x, z, apart }: typeof RICE | typeof TEA): Spot[] {
  return Array.from({ length: PATCH_COUNT }, (_, index) => ({
    x: x + (index % 3) * apart[0],
    z: z + Math.floor(index / 3) * apart[1],
  }));
}

/** The player's own patches: a bed of the garden by the dike road, a corner of a paddy, some tea. */
export const OWN_PATCHES: FarmPatches = {
  greens: Array.from({ length: PATCH_COUNT }, (_, index) => {
    const { minX, maxX, z } = OWN_GARDEN_BED;
    return { x: minX + ((index + 0.5) / PATCH_COUNT) * (maxX - minX), z };
  }),
  rice: rows(RICE),
  tea: rows(TEA),
};

/** The ground round them that is nobody else's, so that no farmer minds who walks there. */
const OWN_GROUND: readonly Bounds[] = Object.values(OWN_PATCHES).map((patches) => {
  const [xs, zs] = [patches.map(({ x }) => x), patches.map(({ z }) => z)];
  return {
    minX: Math.min(...xs) - 1.1,
    maxX: Math.max(...xs) + 1.1,
    minZ: Math.min(...zs) - 1.1,
    maxZ: Math.max(...zs) + 1.1,
  };
});

export const isOwnGround = (x: number, z: number): boolean =>
  OWN_GROUND.some(({ minX, maxX, minZ, maxZ }) => x > minX && x < maxX && z > minZ && z < maxZ);

/** Where the boards stand, over ground that is so high there. */
export function ownBoards(
  heightAt: (x: number, z: number) => number,
): Readonly<Record<PlotId, NameBoardPlace>> {
  const board = (x: number, z: number, yaw: number): NameBoardPlace => ({
    x,
    y: Math.max(heightAt(x, z), 0) + BOARD,
    z,
    yaw,
  });
  const { minX, maxX, z } = OWN_GARDEN_BED;
  return {
    greens: board((minX + maxX) / 2, z + 0.95, FACING.south + Math.PI),
    rice: board(4.2, -51.2, FACING.west + Math.PI),
    tea: board(166.5, -66.85, FACING.west + Math.PI),
  };
}
