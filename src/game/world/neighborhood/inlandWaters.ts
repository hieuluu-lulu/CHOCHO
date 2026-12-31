import type { Bounds } from '../../physics/CollisionWorld';
import { LAKE } from '../countryside/eastLayout';
import { GROVE_POND } from '../countryside/groveLayout';
import { COUNTRY_WATER } from '../countryside/layout';
import { GUANYIN_POND, PAGODA_LEVEL } from '../countryside/pagodaLayout';
import { POND_KERB, WATER_LEVEL } from '../kit/pond';
import { CANAL_LEVEL } from '../terrain/Channel';
import type { InlandWater } from '../water/waterSheet';
import { BACKYARD_PONDS } from './backyard';
import { POND } from './buildPondBlock';
import { area } from './layout';

/** A lake or a pond without a bank lies as high as the grass round it, just over it. */
const BRIMFUL = 0.04;

const inKerb = (x: number, z: number, halfX: number, halfZ: number): Bounds =>
  area(x - halfX + POND_KERB, z - halfZ + POND_KERB, x + halfX - POND_KERB, z + halfZ - POND_KERB);

/** All water inland but the river: the canals of the fields, the ponds, and the lake of lotus. */
export const INLAND_WATERS: readonly InlandWater[] = [
  ...COUNTRY_WATER.map((canal, index) => ({
    ...canal,
    id: `canal-${String(index + 1)}`,
    level: CANAL_LEVEL,
    edge: 'bank' as const,
  })),
  { id: 'lake', ...LAKE, round: true, level: BRIMFUL, current: 0 },
  { id: 'egret-pond', ...GROVE_POND, round: true, level: BRIMFUL, current: 0 },
  {
    id: 'pond',
    ...inKerb(POND.x, POND.z, POND.sizeX / 2, POND.sizeZ / 2),
    edge: 'brick',
    level: WATER_LEVEL,
    current: 0,
  },
  {
    id: 'pagoda-pond',
    ...inKerb(GUANYIN_POND.x, GUANYIN_POND.z, GUANYIN_POND.halfX, GUANYIN_POND.halfZ),
    edge: 'brick',
    level: PAGODA_LEVEL + WATER_LEVEL,
    current: 0,
  },
  ...BACKYARD_PONDS,
];
