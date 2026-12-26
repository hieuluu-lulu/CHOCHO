import { describe, expect, it } from 'vitest';
import { DAY_BEGINS } from '../../src/data/day';
import { MEAL_TIMES } from '../../src/data/evening';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import { FolkSystem } from '../../src/game/systems/FolkSystem';
import { Hush } from '../../src/game/systems/Hush';
import type { Bounds } from '../../src/game/physics/CollisionWorld';
import { VERANDA_FLOOR } from '../../src/game/world/kit/countryHouseFrame';
import {
  inHouse,
  NEIGHBOUR_BEDS,
  NEIGHBOUR_HOMES,
  NEIGHBOUR_KIN,
  neighbourRoom,
} from '../../src/game/world/neighborhood/neighbourHomes';
import { HOUSE_PLANS, NEIGHBOUR_IDS } from '../../src/game/world/neighborhood/neighbourPlan';
import { createNeighborhoodNav, roam } from './neighborhoodMap';

const { world } = createNeighborhoodNav();
const { radius, height, stepHeight } = PLAYER_CONFIG;

/** When they sit down to them. */
const MEALS = { noon: MEAL_TIMES[0]?.[0] ?? 0, evening: MEAL_TIMES[1]?.[0] ?? 0 };

const holds = ({ minX, maxX, minZ, maxZ }: Bounds, x: number, z: number): boolean =>
  x > minX && x < maxX && z > minZ && z < maxZ;

describe('the houses of the friends', () => {
  const lanes = roam(world, stepHeight, { minX: -23, maxX: 23, minZ: -46, maxZ: 6 });

  it('can be walked into from the lane, to the beds and to wherever there is something to do', () => {
    for (const id of NEIGHBOUR_IDS) {
      const { walls, beds, hearth, dishes } = HOUSE_PLANS[id];
      const [front] = [HOUSE_PLANS[id].depth / 2];
      const spots: [string, number, number][] = [
        ['threshold', 0, -front + 0.5],
        ['altar', 0, front - 1.15],
        ...walls.map(({ x, door }): [string, number, number] => ['doorway', x, door]),
      ];
      // From the free side of every bed one can talk to whoever lies there.
      for (const { x, z, yaw, kind } of beds) {
        const out = (kind === 'wood' ? 0.63 : 0.43) + radius + 0.12;
        const along = Math.abs(Math.sin(yaw)) > 0.5;
        spots.push(['bed', along ? x - Math.sign(x) * out : x, along ? z : z - Math.sign(z) * out]);
      }
      if (hearth) spots.push(['hearth', hearth.x + 0.36, hearth.z - 0.31 - radius - 0.1]);
      spots.push(['dishes', dishes.x - Math.sign(dishes.x) * (0.21 + radius + 0.1), dishes.z]);
      for (const [name, x, z] of spots) {
        const there = inHouse(id, x, z);
        expect(holds(neighbourRoom(id), there.x, there.z), `${id} ${name}`).toBe(true);
        expect(lanes.reaches(there.x, there.z, VERANDA_FLOOR), `${id} ${name}`).toBe(true);
      }
    }
  });

  it('are gone into without walking through the furniture, up to a seat', () => {
    for (const { id, within } of NEIGHBOUR_HOMES) {
      if (!within) throw new Error(`${id} stays behind the door`);
      const { way, place } = within;
      expect(place.seat, id).toBeDefined();
      way.slice(1).forEach((to, index) => {
        const from = way[index] ?? to;
        const floor = VERANDA_FLOOR;
        expect(
          world.isSegmentClear(from.x, from.z, to.x, to.z, 0.2, floor + 0.05, floor + height),
          `${id} ${String(index)}`,
        ).toBe(true);
      });
    }
  });

  it('have a bed for everybody who lives there, and nobody lies in somebody else', () => {
    const lying = [
      ...NEIGHBOUR_BEDS.map(({ id, x, z }) => ({ name: id, x, z })),
      ...NEIGHBOUR_KIN.flatMap(({ id, people }) =>
        people
          .filter(({ when }) => when === 'night')
          .map(({ seed, x, z }) => ({ name: `${id} ${String(seed)}`, x, z })),
      ),
    ];
    expect(lying).toHaveLength(6 + NEIGHBOUR_IDS.flatMap((id) => HOUSE_PLANS[id].kin).length);
    lying.forEach((one, index) => {
      for (const other of lying.slice(index + 1))
        expect(
          Math.hypot(one.x - other.x, one.z - other.z),
          `${one.name}, ${other.name}`,
        ).toBeGreaterThan(0.5);
    });
  });
});

describe('the families of the friends', () => {
  /** Who is where of a family; `looks`: the player stands in the house and sees them. */
  function family() {
    const hush = new Hush();
    const folk = new FolkSystem(world, NEIGHBOUR_KIN, undefined, hush);
    const visitor = { x: 0, y: 0, z: 0, quick: false } as never;
    const at = (time: number, night = false): Record<string, number> => {
      hush.asleep = night;
      folk.update(1 / 60, visitor, { time, wakeful: false });
      const count: Record<string, number> = {};
      for (const { people } of folk.groups)
        for (const { home, placement } of people)
          if (!home) count[placement.when ?? 'day'] = (count[placement.when ?? 'day'] ?? 0) + 1;
      return count;
    };
    return { hush, folk, at };
  }

  it('are at work by day, at the table at noon and in the evening, and in bed at night', () => {
    const { hush, at } = family();
    hush.look(0, -200, 0, -1);
    const all = NEIGHBOUR_IDS.flatMap((id) => HOUSE_PLANS[id].kin);
    const eating = all.filter(({ meal }) => meal !== null).length;
    const { noon, evening } = MEALS;
    expect(at(60)).toEqual({ day: all.length });
    expect(at(noon + 5)).toEqual({ meal: eating, day: all.length - eating });
    expect(at(evening - 5)).toEqual({ day: all.length });
    expect(at(evening + 5)).toEqual({ meal: eating, day: all.length - eating });
    expect(at(DAY_BEGINS.night + 5, true)).toEqual({ night: all.length });
    expect(at(5)).toEqual({ day: all.length });
  });

  it('do not get up from the table, or lie down, before the eyes of the player', () => {
    const { hush, at } = family();
    const { noon } = MEALS;
    const [first] = NEIGHBOUR_KIN;
    const [mother] = first?.people ?? [];
    if (!mother) throw new Error('Nobody at home');
    hush.look(0, -200, 0, -1);
    const before = at(60).day ?? 0;
    // Beside the hearth of the first house.
    hush.look(mother.x, mother.z, 1, 0);
    expect(at(noon + 5).day).toBeGreaterThan(before - before);
    expect(at(noon + 5).day ?? 0).toBeGreaterThan(1);
    hush.look(0, -200, 0, -1);
    expect(at(noon + 6).day).toBe(1);
  });

  it('are not counted among the crowd, that goes home elsewhere', () => {
    const { folk, at } = family();
    at(60);
    expect(folk.count).toBe(0);
  });
});
