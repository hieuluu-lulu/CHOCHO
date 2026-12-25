import type { SpeakerId } from '../../../data/story';
import type { VillagerBed } from '../../entities/Villager/Villager';
import type { Spot } from '../../navigation/Spot';
import { COUNTRY_HOUSE_VERANDA, VERANDA_FLOOR } from '../kit/countryHouseFrame';
import { HAMMOCK } from '../kit/homeRoom';
import { FISHER_HUT } from './buildRiverside';
import { HOUSE_F, HOUSE_H } from './buildVillageYard';
import { COMPOUND_C, COMPOUND_D, COMPOUND_E, HOME_COMPOUND, POND_COMPOUND } from './compoundPlan';
import { HOUSE_DEPTH, onMap, type CompoundOptions } from './compounds';
import { HOME } from './homePlan';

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
function doorOf(compound: CompoundOptions): Front {
  const { house } = compound;
  const [x, z] = [house.offset ?? 0, house.yard + COUNTRY_HOUSE_VERANDA];
  const { minX, minZ } = onMap(compound, x, z, x, z);
  return { x: minX, z: minZ, yaw: compound.yaw };
}

/** The front door of a house that stands by itself. */
const frontOf = (house: Front): Front => ({ ...ahead(house, HOUSE_DEPTH / 2), yaw: house.yaw });

/** So far from the middle of the hammock towards its head, on the map. */
function inHammock(along: number): Spot {
  const { x, z } = HOME.hammock;
  const { minX, minZ } = onMap(HOME_COMPOUND, x + along, z, x + along, z);
  return { x: minX, z: minZ };
}

/**
 * Where everybody sleeps. They all live in Xóm Quẹo, each behind the door of a house of their own,
 * where one can knock; only ông Lái has his bed in the hut by the river, close to his boat. None of
 * the doors is in Vàng's yard. The player's mother lies in the hammock in the front of the room.
 */
export const NEIGHBORHOOD_BEDS: readonly VillagerBed[] = [
  behind('ti', doorOf(COMPOUND_C), VERANDA_FLOOR),
  behind('na', frontOf(HOUSE_H), VERANDA_FLOOR),
  behind('bac-tu', doorOf(COMPOUND_E), VERANDA_FLOOR),
  behind('co-hanh', doorOf(POND_COMPOUND), VERANDA_FLOOR),
  behind('chu-bay', frontOf(HOUSE_F), VERANDA_FLOOR),
  behind('ba-sau', doorOf(COMPOUND_D), VERANDA_FLOOR),
  behind('ong-lai', FISHER_HUT, 0),
  {
    id: 'mother',
    ...inHammock(0),
    y: VERANDA_FLOOR,
    sign: { ...inHammock(0.62), y: VERANDA_FLOOR + 1.5 },
    lies: HAMMOCK.seat,
    // Her feet point to the door, so that she sees who comes in.
    facing: HOME_COMPOUND.yaw + Math.PI / 2,
    solid: false,
  },
];
