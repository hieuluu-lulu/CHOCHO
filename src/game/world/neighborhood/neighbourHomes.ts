import type { FolkGroup, FolkPlacement } from '../../../data/folk';
import type { VillagerBed, VillagerPlacement } from '../../entities/Villager/Villager';
import type { Spot } from '../../navigation/Spot';
import type { Bounds } from '../../physics/CollisionWorld';
import type { VillagerHome } from '../../systems/VillagerRounds';
import { BAMBOO_BED } from '../kit/bambooBed';
import { COUNTRY_HOUSE_VERANDA, VERANDA_FLOOR, WALL } from '../kit/countryHouseFrame';
import { MEAL_TABLE } from '../kit/mealTable';
import { WOODEN_BED } from '../kit/parentsRoom';
import { SETTEE } from '../kit/settee';
import { HOUSE_F, HOUSE_H } from './buildVillageYard';
import { COMPOUND_C, COMPOUND_D, COMPOUND_E, POND_COMPOUND } from './compoundPlan';
import { onMap, type CompoundOptions } from './compounds';
import {
  HOUSE_PLANS,
  NEIGHBOUR_IDS,
  type KinPlan,
  type NeighbourId,
  type Placed,
  type Sleeps,
  type Stool,
} from './neighbourPlan';

/** The middle of a house on the map, and the yaw that turns its front, -Z, where it looks. */
interface Frame extends Spot {
  readonly yaw: number;
}

const inCompound = (compound: CompoundOptions, id: NeighbourId): Frame => {
  const { offset = 0, yard } = compound.house;
  const z = yard + COUNTRY_HOUSE_VERANDA + HOUSE_PLANS[id].depth / 2;
  const { minX, minZ } = onMap(compound, offset, z, offset, z);
  return { x: minX, z: minZ, yaw: compound.yaw };
};

/** Where the houses of the friends stand, and by which door of the hamlet one gets into each. */
const HOUSES: Readonly<Record<NeighbourId, { readonly frame: Frame; readonly door: string }>> = {
  ti: { frame: inCompound(COMPOUND_C, 'ti'), door: 'c' },
  na: { frame: HOUSE_H, door: 'h' },
  'bac-tu': { frame: inCompound(COMPOUND_E, 'bac-tu'), door: 'e' },
  'co-hanh': { frame: inCompound(POND_COMPOUND, 'co-hanh'), door: 'k' },
  'chu-bay': { frame: HOUSE_F, door: 'f' },
  'ba-sau': { frame: inCompound(COMPOUND_D, 'ba-sau'), door: 'd' },
};

/** A spot in a house, on the map. */
export function inHouse(id: NeighbourId, x: number, z: number): Spot {
  const { minX, minZ } = onMap(HOUSES[id].frame, x, z, x, z);
  return { x: minX, z: minZ };
}

/** How far from the middle of a bed towards its foot the hips lie, and two from each other. */
const LYING = { hips: -0.24, apart: 0.29, head: 0.62 } as const;

/** In one of the beds: so far from its middle towards its head, on the side that is theirs. */
function inBed(id: NeighbourId, { bed, side }: Sleeps, along: number): Spot {
  const { x, z, yaw } = bedOf(id, bed);
  const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)];
  const across = side * LYING.apart;
  return inHouse(id, x + along * cos + across * sin, z - along * sin + across * cos);
}

function bedOf(id: NeighbourId, index: number) {
  const bed = HOUSE_PLANS[id].beds[index];
  if (!bed) throw new Error(`No bed ${String(index)} at ${id}`);
  return bed;
}

/** What one lies on, over the floor, and the way that whoever lies there looks. */
function lyingIn(id: NeighbourId, bed: number): { readonly high: number; readonly yaw: number } {
  const { kind, yaw } = bedOf(id, bed);
  const high = (kind === 'wood' ? WOODEN_BED : BAMBOO_BED).height + 0.02;
  return { high, yaw: HOUSES[id].frame.yaw + yaw + Math.PI / 2 };
}

/** Where a stool of the table stands, and the way that whoever sits on it looks: at their bowl. */
function stoolAt(id: NeighbourId, stool: Stool): Required<Placed> {
  const { meal } = HOUSE_PLANS[id];
  const out = MEAL_TABLE.stool;
  if (stool === 0) return { x: meal.x - out, z: meal.z, yaw: -Math.PI / 2 };
  if (stool === 1) return { x: meal.x + out, z: meal.z + 0.04, yaw: Math.PI / 2 };
  return { x: meal.x + 0.02, z: meal.z + out, yaw: 0 };
}

/** They stand behind the stool, and draw it up to the table under them as they sit down. */
const DRAWN_UP = 0.36;

/** Where somebody sits of an evening. */
function seatOf(id: NeighbourId): VillagerPlacement {
  const { seat } = HOUSE_PLANS[id];
  const { frame } = HOUSES[id];
  const common = { id, y: VERANDA_FLOOR, solid: false } as const;
  if (typeof seat === 'object')
    return {
      ...common,
      ...inHouse(id, seat.x, seat.z),
      facing: frame.yaw + seat.yaw,
      seat: { height: SETTEE.seat + 0.05, behind: seat.behind },
    };
  const { x, z, yaw } = stoolAt(id, seat);
  return {
    ...common,
    ...inHouse(id, x + Math.sin(yaw) * DRAWN_UP, z + Math.cos(yaw) * DRAWN_UP),
    facing: frame.yaw + yaw,
    seat: { height: MEAL_TABLE.seat, behind: -DRAWN_UP },
  };
}

/** How each of the friends goes in, and where they spend the evening. */
export const NEIGHBOUR_HOMES: readonly VillagerHome[] = NEIGHBOUR_IDS.map((id) => {
  const place = seatOf(id);
  const way = [...HOUSE_PLANS[id].way.map(({ x, z }) => inHouse(id, x, z)), place];
  return { id, door: HOUSES[id].door, within: { way: way.map(({ x, z }) => ({ x, z })), place } };
});

/** And where they sleep: in a bed that one can walk up to. */
export const NEIGHBOUR_BEDS: readonly VillagerBed[] = NEIGHBOUR_IDS.map((id) => {
  const { sleeps } = HOUSE_PLANS[id];
  const { high, yaw } = lyingIn(id, sleeps.bed);
  return {
    id,
    ...inBed(id, sleeps, LYING.hips),
    y: VERANDA_FLOOR,
    sign: { ...inBed(id, sleeps, LYING.head), y: VERANDA_FLOOR + 1.5 },
    lies: high,
    facing: yaw,
    solid: false,
  };
});

/** What one of a family does by day, at dinner and at night, as three of the same person. */
function hoursOf(
  id: NeighbourId,
  { seed, child, old, day, meal, sleeps }: KinPlan,
): FolkPlacement[] {
  const turn = HOUSES[id].frame.yaw;
  const self = { seed, hat: 'none', ...(child && { child }), ...(old && { old }) } as const;
  const { yaw, x, z, ...chore } = day;
  const hours: FolkPlacement[] = [{ ...self, ...chore, ...inHouse(id, x, z), yaw: turn + yaw }];
  if (meal !== null) {
    const stool = stoolAt(id, meal);
    hours.push({
      ...self,
      ...{ task: 'sit', hold: 'bowl', seat: MEAL_TABLE.seat, when: 'meal' },
      ...inHouse(id, stool.x, stool.z),
      yaw: turn + stool.yaw,
    });
  }
  const { high, yaw: facing } = lyingIn(id, sleeps.bed);
  hours.push({
    ...self,
    ...{ task: 'sleep', seat: high, when: 'night' },
    ...inBed(id, sleeps, LYING.hips),
    yaw: facing,
  });
  return hours;
}

/** The families of the friends, who are always at home: a company for every house. */
export const NEIGHBOUR_KIN: readonly FolkGroup[] = NEIGHBOUR_IDS.map((id) => ({
  id: `kin-${id}`,
  level: VERANDA_FLOOR,
  household: true,
  people: HOUSE_PLANS[id].kin.flatMap((kin) => hoursOf(id, kin)),
}));

/** What is within the walls of a friend's house, out to the threshold. */
export function neighbourRoom(id: NeighbourId): Bounds {
  const { width, depth } = HOUSE_PLANS[id];
  const [x, z] = [width / 2 - WALL, depth / 2 - WALL];
  return onMap(HOUSES[id].frame, -x, -z, x, z);
}
