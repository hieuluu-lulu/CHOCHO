import type { SpeakerId } from '../../../data/story';
import type { VillagerBed } from '../../entities/Villager/Villager';
import type { Spot } from '../../navigation/Spot';
import { COUNTRY_HOUSE_VERANDA, VERANDA_FLOOR } from '../kit/countryHouseFrame';
import { WOODEN_BED } from '../kit/parentsRoom';
import { FISHER_HUT } from './buildRiverside';
import { HOME_COMPOUND } from './compoundPlan';
import { HOUSE_DEPTH, onMap, type CompoundOptions } from './compounds';
import { HOME } from './homePlan';
import { NEIGHBOUR_BEDS } from './neighbourHomes';

/** One stands this close to a door to knock. */
const STEP = 0.32;
/** What somebody has to say hangs before the eaves, where the roof does not hide it. */
const SIGN = { ahead: 2.25, height: 1.75 } as const;

/** A frame whose front looks along its own -Z. */
interface Front extends Spot {
  readonly yaw: number;
}

const ahead = ({ x, z, yaw }: Front, meters: number): Spot => ({
  x: x - Math.sin(yaw) * meters,
  z: z - Math.cos(yaw) * meters,
});

/** Behind the door whose middle this is, on a floor so high. */
function behind(id: SpeakerId, door: Front, y: number): VillagerBed {
  return {
    id,
    ...ahead(door, STEP),
    y,
    facing: door.yaw,
    solid: false,
    sign: { ...ahead(door, SIGN.ahead), y: SIGN.height },
  };
}

/** The front door of the house in a compound. */
export function doorOf(compound: CompoundOptions): Front {
  const { house } = compound;
  const [x, z] = [house.offset ?? 0, house.yard + COUNTRY_HOUSE_VERANDA];
  const { minX, minZ } = onMap(compound, x, z, x, z);
  return { x: minX, z: minZ, yaw: compound.yaw };
}

/** The front door of a house that stands by itself. */
export const frontOf = (house: Front): Front => ({
  ...ahead(house, HOUSE_DEPTH / 2),
  yaw: house.yaw,
});

/**
 * The parents of whoever lives in a house that is laid out like the player's, asleep: her on her
 * side of the bed, and him on his, their heads at the wall on the pillows.
 */
export function parentsBeds(compound: CompoundOptions): readonly [VillagerBed, VillagerBed] {
  const { bed } = HOME.parents;
  /** So far from the middle of the bed towards its head. */
  const inBed = (along: number, aside: number): Spot => {
    const [x, z] = [bed.x + along, bed.z + aside];
    const { minX, minZ } = onMap(compound, x, z, x, z);
    return { x: minX, z: minZ };
  };
  const parent = (id: SpeakerId, aside: number): VillagerBed => ({
    id,
    ...inBed(bed.hips, aside),
    y: VERANDA_FLOOR,
    sign: { ...inBed(0.62, aside), y: VERANDA_FLOOR + 1.5 },
    lies: WOODEN_BED.height + 0.02,
    facing: compound.yaw + Math.PI / 2,
    solid: false,
  });
  return [parent('mother', -bed.apart), parent('father', bed.apart)];
}

/**
 * Where everybody sleeps. They all live in Xóm Quẹo, each in a house of their own that one can go
 * into; only ông Lái has his bed in the hut by the river, close to his boat, and there one knocks.
 * None of the doors is in Vàng's yard. The player's parents have a room of their own, behind the
 * player's.
 */
export const NEIGHBORHOOD_BEDS: readonly VillagerBed[] = [
  ...NEIGHBOUR_BEDS,
  behind('ong-lai', FISHER_HUT, 0),
  ...parentsBeds(HOME_COMPOUND),
];
