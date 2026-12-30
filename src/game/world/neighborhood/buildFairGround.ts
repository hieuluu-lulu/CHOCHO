import { FAIR_CROSSING } from '../countryside/southLayout';
import { addBananaPlant } from '../kit/banana';
import { addBandHut } from '../kit/bandHut';
import { addFairGate, addFairNotice, addLatticeFence } from '../kit/fairGate';
import { addFairHut } from '../kit/fairHut';
import { addTree } from '../kit/plants';
import type { WorldBuilder } from '../WorldBuilder';
import { FAIR_LANE, NEIGHBORHOOD_FAIR } from './fairGround';
import { FACING } from './layout';
import { FAIR_NOTICE } from './neighborhoodPlay';

const CROSSING = (FAIR_CROSSING.east - FAIR_CROSSING.west) / 2;
/**
 * The gate stands on this line, right behind the ditch, and fences run along that on either side; to
 * the west not as far as the kerb of the next crossing, from which one would step up onto it.
 */
export const FAIR_GATE = { x: FAIR_LANE, z: 12.2, width: CROSSING * 2 } as const;
const FENCES = { z: 11.98, west: [-53, -49.15], east: [-45.25, -40.4] } as const;

/**
 * What always stands on bãi hội: the gate over the ditch, the eight huts, chòi cái and the board.
 * By day they are empty. What is put up for a fair is built by `raiseFair`.
 */
export function buildFairGround(world: WorldBuilder): void {
  addFairGate(world, { ...FAIR_GATE, yaw: FACING.north, text: 'BÃI HỘI' });
  addFairNotice(world, { ...FAIR_NOTICE, yaw: FACING.north });
  for (const [from, to] of [FENCES.west, FENCES.east])
    addLatticeFence(world, { x: from, z: FENCES.z, length: to - from });
  NEIGHBORHOOD_FAIR.huts.forEach(({ x, z, yaw }, index) => {
    addFairHut(world, { x, z, yaw, number: index + 1 });
  });
  const { x, z, yaw } = NEIGHBORHOOD_FAIR.bandHut;
  addBandHut(world, { x, z, yaw });
  addTree(world, { x: -42, z: 30.3, scale: 1.5, solid: true });
  // Behind chòi cái, so that no leaf hangs before anybody who looks out of a hut, and clear of the
  // bicycle race, which comes round there on the field path.
  addBananaPlant(world, { x: -46.3, z: 31.8, yaw: 0.6, scale: 1.6, solid: true });
}
