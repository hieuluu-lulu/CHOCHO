import { addCulvertMouth } from '../kit/culvert';
import { addReeds } from '../kit/riverside';
import { addHyacinthRaft } from '../kit/waterHyacinth';
import { CANAL_LEVEL } from '../terrain/Channel';
import type { WorldBuilder } from '../WorldBuilder';
import { alongBanks, MOUTHS } from './waterworks';

/** From west to east what belongs to the canals is built in parts, so that not all of it is drawn. */
export const WATERWORKS = { west: [-90, 0], middle: [0, 108], east: [108, 260] } as const;

/** Rafts and reeds stand about this far apart. */
const RAFTS = 19;
const REEDS = 23;

/** The mouths of culverts, water hyacinth that has got stuck at the banks, and reeds. */
export function buildWaterworks(world: WorldBuilder, part: keyof typeof WATERWORKS): void {
  const [from, to] = WATERWORKS[part];
  const isHere = ({ x }: { readonly x: number }): boolean => x >= from && x < to;
  for (const mouth of MOUTHS.filter(isHere)) addCulvertMouth(world, mouth);
  alongBanks(RAFTS, 0.42, 7)
    .filter(isHere)
    .forEach((spot, index) => {
      addHyacinthRaft(world, { ...spot, y: CANAL_LEVEL, count: 2 + (index % 3) });
    });
  for (const spot of alongBanks(REEDS, 0.05, 13).filter(isHere))
    addReeds(world, { ...spot, count: 6, spread: 0.45 });
}
