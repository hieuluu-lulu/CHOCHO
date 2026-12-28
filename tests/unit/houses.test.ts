import { describe, expect, it } from 'vitest';
import { PALETTE } from '../../src/data/palette';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import { CollisionWorld } from '../../src/game/physics/CollisionWorld';
import type { Solid } from '../../src/game/physics/Solid';
import { DONG_FARMS } from '../../src/game/world/countryside/buildCountryside';
import { ISLET_HOMES } from '../../src/game/world/islet/buildHomes';
import {
  addCountryHouse,
  COUNTRY_HOUSE_ANNEX,
  COUNTRY_HOUSE_VERANDA,
  type CountryHouseOptions,
} from '../../src/game/world/kit/countryHouse';
import { DOOR, VERANDA_FLOOR } from '../../src/game/world/kit/countryHouseFrame';
import { HOUSE_MODELS, HOUSE_MODULES } from '../../src/game/world/kit/house/catalogue';
import { HOUSE_MODEL_IDS, type HouseModelId } from '../../src/game/world/kit/house/models';
import { ALL_COMPOUNDS } from '../../src/game/world/neighborhood/compoundPlan';
import type { CompoundOptions } from '../../src/game/world/neighborhood/compounds';
import { HAMLETS } from '../../src/game/world/neighborhood/hamlets';
import { HOUSE_PLANS, NEIGHBOUR_IDS } from '../../src/game/world/neighborhood/neighbourPlan';
import {
  BLOCKING,
  BOUNDS,
  boxes,
  build,
  distanceTo,
  largestLip,
  LIP,
  STANDABLE,
  type Built,
} from './kitChecks';

const { radius: PLAYER_RADIUS, height: PLAYER_HEIGHT } = PLAYER_CONFIG;
/** A player walks upright under this, and whoever jumps from a veranda gets this high. */
const WALK_UNDER = 2.19;
const HEAD_ROOM = 2.8;

const [WIDTH, DEPTH] = [7.6, 4.6];
const FRONT = -DEPTH / 2;
const EDGE = FRONT - COUNTRY_HOUSE_VERANDA;

/** The most triangles that a house of a kind may cost, without a wing. */
const BUDGETS: Readonly<Record<HouseModelId, number>> = {
  gian: 2500,
  ruong: 4200,
  'chu-l': 3300,
  bang: 3500,
  la: 4300,
  lau: 6100,
};

type Extra = Partial<CountryHouseOptions>;
const house = (model: HouseModelId, extra: Extra = {}): Built =>
  build((world) => {
    addCountryHouse(world, {
      width: WIDTH,
      depth: DEPTH,
      wall: PALETTE.limewash,
      model,
      ...extra,
    });
  });

const VARIANTS: readonly (readonly [name: string, extra: Extra])[] = [
  ['alone', {}],
  ['the other way round', { side: -1 }],
  ['with a wing on its left', { annex: 'left' }],
  ['with a wing on its right', { annex: 'right', side: -1 }],
  ['as narrow as they get', { width: 6.5 }],
  ['as wide as they get, turned', { width: 11, depth: 5, yaw: 0.7, x: 3, z: -2 }],
  ['open', { open: true }],
];
const CASES = HOUSE_MODEL_IDS.flatMap((model) =>
  VARIANTS.map(([name, extra]): [HouseModelId, string, Extra] => [model, name, extra]),
);

const stands = (solids: readonly Solid[], x: number, z: number, floor = 0): boolean =>
  new CollisionWorld(solids, BOUNDS).isCircleFree(
    x,
    z,
    PLAYER_RADIUS,
    floor,
    floor + PLAYER_HEIGHT,
  );

describe('the kinds of houses', () => {
  it('are six, each with a name of its own', () => {
    expect(HOUSE_MODELS.map(({ id }) => id)).toEqual([...HOUSE_MODEL_IDS]);
    expect(new Set(HOUSE_MODELS.map(({ name }) => name)).size).toBe(6);
  });

  it.each(CASES)('%s, %s: can be stood on or keeps the player out', (model, _, extra) => {
    for (const { minY, maxY } of house(model, extra).solids) {
      expect(maxY <= STANDABLE || maxY >= BLOCKING, `top at ${String(maxY)}`).toBe(true);
      // One walks under what does not stand on the ground, but for a blind that is propped up.
      const blind = model === 'la' && minY < 1.1;
      if (minY > 0 && !blind) expect(minY).toBeGreaterThanOrEqual(WALK_UNDER);
    }
  });

  it.each(CASES)('%s, %s: shows nothing within reach that does not block', (model, _, extra) => {
    expect(largestLip(house(model, extra))).toBeLessThanOrEqual(LIP + 1e-4);
  });

  it.each(HOUSE_MODEL_IDS)('%s: stays on its lot, with its wing where a wing belongs', (model) => {
    const across = WIDTH / 2 + 0.75;
    const alone = house(model).bounds;
    expect(alone.min.x).toBeGreaterThan(-across);
    expect(alone.max.x).toBeLessThan(across);
    expect(alone.min.z).toBeGreaterThan(EDGE - 0.75);
    expect(alone.max.z).toBeLessThan(DEPTH / 2 + 0.75);
    const wing = house(model, { annex: 'right' });
    expect(wing.bounds.min.x).toBeGreaterThan(-across);
    expect(wing.bounds.max.x).toBeLessThan(WIDTH / 2 + COUNTRY_HOUSE_ANNEX + 0.6);
    const body = boxes(wing.solids).find(({ minY, x }) => minY === 0 && x > WIDTH / 2);
    expect(body?.x).toBeCloseTo((WIDTH + COUNTRY_HOUSE_ANNEX) / 2);
    expect(body?.halfX).toBeCloseTo(COUNTRY_HOUSE_ANNEX / 2);
  });

  it.each(HOUSE_MODEL_IDS)('%s: blocks as one body as high as what one sees of it', (model) => {
    const { solids, bounds } = house(model);
    const [body] = boxes(solids);
    expect(body).toMatchObject({ x: 0, z: 0, halfX: WIDTH / 2, halfZ: DEPTH / 2, minY: 0 });
    // Only an aerial or the clothes on a line are higher.
    expect(body?.maxY).toBeGreaterThan(bounds.max.y - 2.4);
  });

  it.each(HOUSE_MODEL_IDS)('%s: has a veranda to walk on, up to the door', (model) => {
    for (const side of [1, -1] as const) {
      const { solids } = house(model, { side });
      const middle = (FRONT + EDGE) / 2;
      const collision = new CollisionWorld(solids, BOUNDS);
      expect(collision.groundHeight(0, middle, PLAYER_RADIUS, 0.3)).toBeCloseTo(VERANDA_FLOOR);
      // From the yard to the door.
      for (const z of [EDGE - 1, EDGE - 0.35]) expect(stands(solids, 0, z)).toBe(true);
      for (let z = EDGE - 0.2; z < FRONT - PLAYER_RADIUS; z += 0.1)
        expect(stands(solids, 0, z, VERANDA_FLOOR), `z ${z.toFixed(1)}`).toBe(true);
      const over = collision.ceilingHeight(0, middle, PLAYER_RADIUS, VERANDA_FLOOR);
      expect(over).toBeGreaterThanOrEqual(WALK_UNDER);
      expect(over).toBeLessThan(HEAD_ROOM);
    }
  });

  it.each(HOUSE_MODEL_IDS)('%s: can be gone into where its door stands open', (model) => {
    for (const side of [1, -1] as const) {
      const { solids, vertices } = house(model, { open: true, side });
      for (let z = EDGE - 0.2; z < DEPTH / 2 - 0.6; z += 0.1)
        expect(stands(solids, 0, z, VERANDA_FLOOR), `z ${z.toFixed(1)}`).toBe(true);
      // All along the veranda, past a blind that is propped up, and a bay leaves it open as well.
      for (let x = -WIDTH / 2 + 0.4; x < WIDTH / 2 - 0.4; x += 0.1)
        expect(stands(solids, x, FRONT - 0.76, VERANDA_FLOOR), `x ${x.toFixed(1)}`).toBe(true);
      // Nothing hangs into the doorway.
      const inWay = vertices.filter(
        ({ x, y, z }) =>
          Math.abs(x) < DOOR.width / 2 - 0.02 &&
          y > VERANDA_FLOOR + 0.02 &&
          y < VERANDA_FLOOR + DOOR.height - 0.02 &&
          z > EDGE + 0.4 &&
          z < DEPTH / 2 - 0.3,
      );
      expect(inWay).toHaveLength(0);
      // And there are four walls round the room.
      for (const [x, z] of [
        [WIDTH / 2, 0],
        [-WIDTH / 2, 0],
        [0, DEPTH / 2],
        [WIDTH / 3, FRONT],
        [-WIDTH / 3, FRONT],
      ] as const)
        expect(solids.some((solid) => distanceTo(solid, x, z) < 1e-6 && solid.maxY > 2)).toBe(true);
    }
  });

  it.each(HOUSE_MODEL_IDS)('%s: is the same every time, and as backdrop too', (model) => {
    const [first, second] = [house(model), house(model)];
    expect(second.vertices).toEqual(first.vertices);
    expect(second.solids).toEqual(first.solids);
    const backdrop = house(model, { solid: false, annex: 'left' });
    expect(backdrop.solids).toHaveLength(0);
    expect(backdrop.vertices).toEqual(house(model, { annex: 'left' }).vertices);
  });

  it.each(HOUSE_MODEL_IDS)('%s: stays within its triangle budget', (model) => {
    expect(house(model).triangles).toBeLessThanOrEqual(BUDGETS[model]);
  });
});

describe('the parts of houses', () => {
  it('are of every kind, each with a name of its own', () => {
    expect(new Set(HOUSE_MODULES.map(({ kind }) => kind)).size).toBe(6);
    expect(new Set(HOUSE_MODULES.map(({ id }) => id)).size).toBe(HOUSE_MODULES.length);
    expect(new Set(HOUSE_MODULES.map(({ name }) => name)).size).toBe(HOUSE_MODULES.length);
  });

  it.each(HOUSE_MODULES)('$id: can be looked at by itself', ({ add }) => {
    const { vertices, bounds } = build((world) => {
      add(world);
    });
    expect(vertices.length).toBeGreaterThan(8);
    expect(Math.hypot(bounds.min.x, bounds.min.z)).toBeLessThan(9);
    expect(bounds.min.y).toBeGreaterThan(-0.01);
  });
});

/** Where a house stands and what is seen of it from afar. */
type Seen = Pick<CountryHouseOptions, 'model' | 'wall' | 'roof' | 'paint'> & {
  readonly x: number;
  readonly z: number;
};
const onLots = (lots: readonly CompoundOptions[]): Seen[] =>
  lots.map(({ x, z, house: seen }) => ({ ...seen, x, z }));
const looksOf = ({ model, wall, roof, paint }: Seen): string => [model, wall, roof, paint].join();

describe('neighbours', () => {
  const places: readonly (readonly [string, readonly Seen[]])[] = [
    ['Xóm Quẹo', onLots(ALL_COMPOUNDS)],
    ['Xóm Bến', onLots(HAMLETS.ben)],
    ['Xóm Dưới', onLots(HAMLETS.duoi)],
    ['Xóm Chùa', onLots(HAMLETS.chua)],
    ['Xóm Đồng', onLots(DONG_FARMS)],
    ['the islet', ISLET_HOMES],
  ];

  it.each(places)('in %s live in houses of different kinds', (_, seen) => {
    expect(new Set(seen.map(({ model }) => model)).size).toBeGreaterThanOrEqual(3);
    for (const [at, one] of seen.entries()) {
      const away = ({ x, z }: Seen): number => Math.hypot(x - one.x, z - one.z);
      const others = seen
        .filter((other, index) => index !== at && away(other) < 20)
        .sort((a, b) => away(a) - away(b))
        .slice(0, 2);
      for (const other of others)
        expect(other.model, `${String(one.x)}, ${String(one.z)}`).not.toBe(one.model);
      // Nowhere in the place is there a second one just like it, clay and thatch aside.
      const twins = seen.filter((other) => looksOf(other) === looksOf(one));
      if (one.model !== 'la') expect(twins).toHaveLength(1);
    }
  });

  it('whom one can visit do not live alike either', () => {
    const models = NEIGHBOUR_IDS.map((id) => HOUSE_PLANS[id].model);
    expect(new Set(models).size).toBeGreaterThanOrEqual(5);
  });
});
