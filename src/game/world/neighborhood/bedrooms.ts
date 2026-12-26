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

/** In the bed of the player's parents: so far from its middle towards its head, on her side or his. */
function inBed(along: number, side: 'hers' | 'his'): Spot {
  const { bed } = HOME.parents;
  const [x, z] = [bed.x + along, bed.z + (side === 'hers' ? -bed.apart : bed.apart)];
  const { minX, minZ } = onMap(HOME_COMPOUND, x, z, x, z);
  return { x: minX, z: minZ };
}

/** One of the player's parents, asleep. */
function parent(id: SpeakerId, side: 'hers' | 'his'): VillagerBed {
  return {
    id,
    ...inBed(HOME.parents.bed.hips, side),
    y: VERANDA_FLOOR,
    sign: { ...inBed(0.62, side), y: VERANDA_FLOOR + 1.5 },
    lies: WOODEN_BED.height + 0.02,
    // Their heads lie at the wall, on the pillows.
    facing: HOME_COMPOUND.yaw + Math.PI / 2,
    solid: false,
  };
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
  parent('mother', 'hers'),
  parent('father', 'his'),
];
