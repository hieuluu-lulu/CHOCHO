import { describe, expect, it } from 'vitest';
import { PALETTE } from '../../src/data/palette';
import { CollisionWorld } from '../../src/game/physics/CollisionWorld';
import type { Solid } from '../../src/game/physics/Solid';
import { addBambooBed } from '../../src/game/world/kit/bambooBed';
import { addCountryGate, COUNTRY_GATE_PILLAR } from '../../src/game/world/kit/countryGate';
import {
  addCountryHouse,
  COUNTRY_HOUSE_ANNEX,
  COUNTRY_HOUSE_VERANDA,
} from '../../src/game/world/kit/countryHouse';
import { addShed } from '../../src/game/world/kit/sheds';
import { addShrine } from '../../src/game/world/kit/shrine';
import { addTeaStall, TEA_STALL_DEPTH, TEA_STALL_WIDTH } from '../../src/game/world/kit/teaStall';
import { addWell, WELL_RADIUS } from '../../src/game/world/kit/well';
import type { WorldBuilder } from '../../src/game/world/WorldBuilder';
import {
  BLOCKING,
  BOUNDS,
  boxes,
  build,
  cylinders,
  distanceTo,
  keyOf,
  LIP,
  REACH,
  shows,
  STANDABLE,
  type Built,
} from './kitChecks';

/** A jumping player's head gets this high, so whatever hangs lower has to block. */
const HEAD_ROOM = 2.7;
/** A standing player, on the ground or on a veranda, fits under this. */
const WALK_UNDER = 2.25;
const PLAYER_RADIUS = 0.32;

const HOUSE = { x: 0, z: 0, width: 8, wall: PALETTE.limewash } as const;
const DEPTH = 4.6;

type Place = (world: WorldBuilder) => void;

/** Every piece as a village uses it, with the most triangles it may cost. */
const PIECES: Readonly<Record<string, readonly [place: Place, budget: number]>> = {
  'country house': [
    (world) => {
      addCountryHouse(world, HOUSE);
    },
    2800,
  ],
  'widest country house, turned, with a kitchen wing': [
    (world) => {
      addCountryHouse(world, {
        x: 3,
        z: -2,
        yaw: 0.7,
        width: 11,
        depth: 5,
        wall: PALETTE.wallWhite,
        roof: PALETTE.stone,
        annex: 'right',
      });
    },
    4300,
  ],
  'country house with the kitchen on its left': [
    (world) => {
      addCountryHouse(world, { ...HOUSE, width: 7, annex: 'left' });
    },
    3700,
  ],
  'thatched shed': [
    (world) => {
      addShed(world, { x: 0, z: 0 });
    },
    1300,
  ],
  'tiled shed, larger and turned': [
    (world) => {
      addShed(world, { x: -2, z: 5, yaw: 1.1, width: 3.8, depth: 3, roof: 'tile' });
    },
    1600,
  ],
  'tiled gate': [
    (world) => {
      addCountryGate(world, { x: 0, z: 0 });
    },
    500,
  ],
  'wide tiled gate, turned': [
    (world) => {
      addCountryGate(world, { x: 4, z: 2, yaw: 1.2, width: 3 });
    },
    500,
  ],
  'bamboo gate': [
    (world) => {
      addCountryGate(world, { x: 0, z: 0, style: 'bamboo' });
    },
    220,
  ],
  'tea stall': [
    (world) => {
      addTeaStall(world, { x: 0, z: 0 });
    },
    1300,
  ],
  'tea stall, turned': [
    (world) => {
      addTeaStall(world, { x: -6, z: 3, yaw: -0.9 });
    },
    1300,
  ],
  well: [
    (world) => {
      addWell(world, { x: 0, z: 0 });
    },
    420,
  ],
  shrine: [
    (world) => {
      addShrine(world, { x: 1, z: 1, yaw: 2 });
    },
    320,
  ],
  'bamboo bed': [
    (world) => {
      addBambooBed(world, { x: 0, z: 0, yaw: 0.4 });
    },
    160,
  ],
};
const NAMES = Object.keys(PIECES);
const piece = (name: string): Built => build(PIECES[name]?.[0] ?? (() => undefined));

/** How far anything visible below `height` sticks out of the solids at its own height. */
function largestLipBelow({ solids, vertices }: Built, height: number, from = 0): number {
  let largest = 0;
  for (const { x, y, z } of vertices) {
    if (y >= height || y < from) continue;
    const level = solids.filter((solid) => solid.minY <= y + LIP && solid.maxY >= y - LIP);
    largest = Math.max(largest, Math.min(...level.map((solid) => distanceTo(solid, x, z))));
  }
  return largest;
}

const collide = (solids: readonly Solid[]): CollisionWorld => new CollisionWorld(solids, BOUNDS);
const stands = (solids: readonly Solid[], x: number, z: number, floor = 0): boolean =>
  collide(solids).isCircleFree(x, z, PLAYER_RADIUS, floor, floor + WALK_UNDER - 0.14);

describe('country kit', () => {
  it.each(NAMES)('%s: every solid can be stood on or keeps the player out', (name) => {
    const { solids } = piece(name);
    expect(solids.length).toBeGreaterThan(0);
    for (const solid of solids) {
      const ok = solid.maxY <= STANDABLE || solid.maxY >= BLOCKING;
      expect(ok, `${name}: top at ${String(solid.maxY)}`).toBe(true);
    }
  });

  it.each(NAMES)('%s: what can be touched is covered by a solid', (name) => {
    // The stone apron around the well lies flat on the ground.
    const from = name === 'well' ? 0.05 : 0;
    expect(largestLipBelow(piece(name), REACH, from)).toBeLessThanOrEqual(LIP + 1e-4);
  });

  it.each(NAMES)('%s: nothing hangs where a jumping player passes through it', (name) => {
    expect(largestLipBelow(piece(name), HEAD_ROOM, REACH)).toBeLessThanOrEqual(LIP + 1e-4);
  });

  it.each(NAMES)('%s: stays within its triangle budget', (name) => {
    expect(piece(name).triangles).toBeLessThanOrEqual(PIECES[name]?.[1] ?? 0);
  });

  it.each(NAMES)('%s: is built the same way every time', (name) => {
    const [first, second] = [piece(name), piece(name)];
    expect(second.solids).toEqual(first.solids);
    expect(second.vertices).toEqual(first.vertices);
  });
});

describe('country house', () => {
  const house = build((world) => {
    addCountryHouse(world, HOUSE);
  });
  const front = -DEPTH / 2;
  const edge = front - COUNTRY_HOUSE_VERANDA;

  it('has a veranda of the promised depth and a kitchen wing of the promised width', () => {
    expect(COUNTRY_HOUSE_VERANDA).toBe(1.4);
    expect(COUNTRY_HOUSE_ANNEX).toBe(2.8);
  });

  it('blocks as a body up to its ridge, a veranda floor, four columns and the roof over them', () => {
    const [body, floor, ...rest] = boxes(house.solids);
    expect(house.solids).toHaveLength(7);
    expect(body).toMatchObject({ x: 0, z: 0, halfX: 4, halfZ: DEPTH / 2, minY: 0 });
    expect(body?.maxY).toBeGreaterThanOrEqual(house.bounds.max.y - 1e-6);
    expect(floor).toMatchObject({ x: 0, halfX: 4, minY: 0, maxY: 0.14 });
    expect(floor?.z).toBeCloseTo(front - COUNTRY_HOUSE_VERANDA / 2);
    expect(floor?.halfZ).toBeCloseTo(COUNTRY_HOUSE_VERANDA / 2);

    const columns = rest.filter((solid) => solid.minY === 0);
    expect(columns).toHaveLength(4);
    for (const column of columns) {
      expect(column.halfX).toBeCloseTo(0.1);
      expect(column.halfZ).toBeCloseTo(0.1);
      expect(column.maxY).toBeGreaterThanOrEqual(BLOCKING);
      expect(column.z).toBeGreaterThan(edge);
      expect(column.z).toBeLessThan(edge + 0.3);
    }
    // Evenly spaced, the outer ones near the corners.
    const across = columns.map(({ x }) => x);
    expect(across[0]).toBeCloseTo(-3.68);
    for (const [i, x] of across.entries()) expect(x).toBeCloseTo(-3.68 + (i * 7.36) / 3);

    const overhead = rest.filter((solid) => solid.minY > 0);
    expect(overhead).toHaveLength(1);
    const [slab] = overhead;
    expect(slab?.minY).toBeGreaterThanOrEqual(WALK_UNDER);
    expect(slab?.maxY).toBeGreaterThanOrEqual(BLOCKING);
    // It covers the roof from the front wall to the edge of the eaves, and across both gables.
    expect((slab?.z ?? 0) + (slab?.halfZ ?? 0)).toBeCloseTo(front);
    expect((slab?.z ?? 0) - (slab?.halfZ ?? 0)).toBeLessThan(edge - 0.2);
    expect(slab?.halfX).toBeGreaterThan(4.2);
  });

  it('lets a player step onto the veranda and walk along it, under the roof', () => {
    const collision = collide(house.solids);
    const middle = (front + edge) / 2;
    expect(collision.groundHeight(0, middle, PLAYER_RADIUS, 0.3)).toBeCloseTo(0.14);
    for (const x of [-3.3, -2.4, 0, 2.4, 3.3])
      expect(stands(house.solids, x, middle, 0.14)).toBe(true);
    // Between the columns, from the yard.
    for (const z of [edge - 1, edge - 0.35]) expect(stands(house.solids, 0, z)).toBe(true);
    // Jumping there ends at the roof, not in it.
    expect(collision.ceilingHeight(0, middle, PLAYER_RADIUS, 0.14)).toBeGreaterThanOrEqual(
      WALK_UNDER,
    );
    expect(collision.ceilingHeight(0, middle, PLAYER_RADIUS, 0.14)).toBeLessThan(HEAD_ROOM);

    // Nothing but the floor and the columns stands on the veranda.
    for (let x = -3.95; x <= 3.95; x += 0.1) {
      for (let z = edge + 0.05; z <= front - 0.05; z += 0.1) {
        const low = house.solids.filter(
          (solid) => solid.minY < WALK_UNDER && distanceTo(solid, x, z) === 0,
        );
        const others = boxes(low).filter((solid) => solid.maxY > 0.14 && solid.halfX > 0.11);
        expect(others).toHaveLength(0);
      }
    }
  });

  it('keeps its eaves above the head of whoever walks up to it', () => {
    const eaves = house.vertices.filter(({ z }) => z < edge - 0.05);
    expect(eaves.length).toBeGreaterThan(8);
    expect(Math.min(...eaves.map(({ y }) => y))).toBeGreaterThanOrEqual(WALK_UNDER);
    // The roof reaches out over the veranda and a little beyond.
    expect(house.bounds.min.z).toBeLessThan(edge - 0.2);
    expect(house.bounds.min.z).toBeGreaterThan(edge - 0.5);
  });

  it('is limewashed in the given colour, under untinted tiles unless told otherwise', () => {
    expect(house.colors.get('plaster')?.has(keyOf(PALETTE.limewash))).toBe(true);
    expect(shows(house.colors.get('roof'), PALETTE.white)).toBe(true);
    expect(shows(house.colors.get('roof'), PALETTE.stone)).toBe(false);
    expect(house.colors.get('plain')?.has(keyOf(PALETTE.paperRed))).toBe(true);
    const weathered = build((world) => {
      addCountryHouse(world, { ...HOUSE, wall: PALETTE.wallBlue, roof: PALETTE.stone });
    });
    expect(weathered.colors.get('plaster')?.has(keyOf(PALETTE.wallBlue))).toBe(true);
    expect(shows(weathered.colors.get('roof'), PALETTE.stone)).toBe(true);
  });

  it('is backdrop without solids, and looks the same', () => {
    const backdrop = build((world) => {
      addCountryHouse(world, { ...HOUSE, annex: 'left', solid: false });
    });
    const solid = build((world) => {
      addCountryHouse(world, { ...HOUSE, annex: 'left' });
    });
    expect(backdrop.solids).toHaveLength(0);
    expect(backdrop.vertices).toEqual(solid.vertices);
  });

  it('takes a kitchen wing on either side, each the mirror image of the other', () => {
    const [left, right] = (['left', 'right'] as const).map((annex) =>
      build((world) => {
        addCountryHouse(world, { ...HOUSE, annex });
      }),
    );
    expect(left?.solids).toHaveLength(9);
    const mirrored = left?.solids.map((solid) => ({ ...solid, x: -solid.x }));
    for (const solid of right?.solids ?? []) {
      const twin = mirrored?.find(
        (other) =>
          Math.abs(other.x - solid.x) < 1e-9 && other.z === solid.z && other.minY === solid.minY,
      );
      expect(twin).toEqual({ ...solid, x: twin?.x });
    }
    // But for the straws of the thatch, of which no two hang alike.
    expect(left?.bounds.min.x).toBeCloseTo(-(right?.bounds.max.x ?? 0), 1);
    expect(left?.bounds.max.x).toBeCloseTo(-(right?.bounds.min.x ?? 0), 1);
    expect(left?.triangles).toBe(right?.triangles);

    // The wing stands against the gable wall, flush with the back and set back from the front.
    const wing = boxes(right?.solids ?? []).find((solid) => solid.minY === 0 && solid.x > 4);
    expect(wing?.x).toBeCloseTo(4 + COUNTRY_HOUSE_ANNEX / 2);
    expect(wing?.halfX).toBeCloseTo(COUNTRY_HOUSE_ANNEX / 2);
    expect((wing?.z ?? 0) + (wing?.halfZ ?? 0)).toBeCloseTo(DEPTH / 2);
    expect((wing?.z ?? 0) - (wing?.halfZ ?? 0)).toBeCloseTo(front + 0.6);
    expect(wing?.maxY).toBeGreaterThanOrEqual(BLOCKING);
    // Its roof is lower than the tiles of the house.
    expect(wing?.maxY).toBeLessThan((right?.bounds.max.y ?? 0) - 0.5);
    const eaves = right?.solids.filter((solid) => solid.minY > 0 && solid.x > 4) ?? [];
    expect(eaves).toHaveLength(1);
    expect(eaves[0]?.minY).toBeGreaterThanOrEqual(WALK_UNDER);
    // A player walks past its door, under the thatch.
    expect(stands(right?.solids ?? [], 5.4, front + 0.6 - 0.4)).toBe(true);
  });
});

describe('shed', () => {
  it('blocks as one box up to its ridge, under eaves that block from head height', () => {
    const shed = build((world) => {
      addShed(world, { x: 0, z: 0 });
    });
    expect(shed.solids).toHaveLength(2);
    const [body, eaves] = boxes(shed.solids);
    expect(body).toMatchObject({ x: 0, z: 0, halfX: 1.6, halfZ: 1.3, minY: 0 });
    expect(body?.maxY).toBeGreaterThanOrEqual(shed.bounds.max.y - 1e-6);
    expect(eaves?.minY).toBeGreaterThanOrEqual(WALK_UNDER);
    expect(eaves?.maxY).toBe(body?.maxY);
    expect(eaves?.halfX).toBeGreaterThanOrEqual(shed.bounds.max.x - 1e-6);
    expect(eaves?.halfZ).toBeGreaterThanOrEqual(shed.bounds.max.z - 1e-6);
    // A player walks along its walls, under the thatch.
    expect(stands(shed.solids, 0, -1.3 - PLAYER_RADIUS)).toBe(true);
    expect(stands(shed.solids, -1.6 - PLAYER_RADIUS, 0)).toBe(true);
  });

  it('is thatched or tiled, on earthen walls', () => {
    const thatched = build((world) => {
      addShed(world, { x: 0, z: 0 });
    });
    const tiled = build((world) => {
      addShed(world, { x: 0, z: 0, roof: 'tile' });
    });
    expect(shows(thatched.colors.get('plaster'), PALETTE.earthWall)).toBe(true);
    expect(shows(thatched.colors.get('plain'), PALETTE.thatch)).toBe(true);
    expect(thatched.colors.has('roof')).toBe(false);
    expect(shows(tiled.colors.get('plain'), PALETTE.thatch)).toBe(false);
    expect(tiled.colors.get('roof')).toEqual(new Set([keyOf(PALETTE.white)]));
  });

  it('follows the size it is given', () => {
    const shed = build((world) => {
      addShed(world, { x: 0, z: 0, width: 4, depth: 3 });
    });
    expect(boxes(shed.solids)[0]).toMatchObject({ halfX: 2, halfZ: 1.5 });
  });
});

describe('country gate', () => {
  const THROUGH = [-1.5, -1, -0.5, -0.25, 0, 0.25, 0.5, 1, 1.5, 2, 2.5];

  it.each([
    ['tile', 2.2],
    ['tile', 3],
    ['bamboo', 2.2],
    ['bamboo', 1.6],
  ] as const)('of %s leaves an opening of %d m free', (style, width) => {
    const { solids } = build((world) => {
      addCountryGate(world, { x: 0, z: 0, width, style });
    });
    const reach = width / 2 - PLAYER_RADIUS - 0.005;
    for (const x of [-reach, 0, reach]) {
      for (const z of THROUGH) {
        expect(
          collide(solids).isCircleFree(x, z, PLAYER_RADIUS, 0, 2.2),
          `${String(x)}, ${String(z)}`,
        ).toBe(true);
      }
    }
    // Nothing stands further out than the room the gate takes, nor in front of the fence line.
    for (const solid of solids.filter(({ minY }) => minY === 0)) {
      expect(Math.abs(solid.x)).toBeLessThan(width / 2 + COUNTRY_GATE_PILLAR);
      expect(solid.z).toBeGreaterThanOrEqual(0);
    }
    for (const side of [-1, 1]) {
      const beside = side * (width / 2 + COUNTRY_GATE_PILLAR / 2);
      expect(collide(solids).isCircleFree(beside, 0, 0.05, 0, 1)).toBe(false);
    }
  });

  it('of tiles stands between brick pillars under a roof, its leaves swung into the yard', () => {
    expect(COUNTRY_GATE_PILLAR).toBe(0.45);
    const gate = build((world) => {
      addCountryGate(world, { x: 0, z: 0 });
    });
    const pillars = boxes(gate.solids).filter((solid) => solid.minY === 0 && solid.yaw === 0);
    expect(pillars).toHaveLength(2);
    for (const pillar of pillars) {
      expect(Math.abs(pillar.x)).toBeCloseTo(1.1 + COUNTRY_GATE_PILLAR / 2);
      expect(pillar).toMatchObject({ z: 0, halfX: 0.225, halfZ: 0.225 });
      expect(pillar.maxY).toBeGreaterThanOrEqual(BLOCKING);
    }
    const leaves = boxes(gate.solids).filter((solid) => solid.minY === 0 && solid.yaw !== 0);
    expect(leaves).toHaveLength(2);
    for (const leaf of leaves) {
      expect(leaf.maxY).toBe(2.4);
      expect(leaf.z).toBeGreaterThan(0.4);
      expect(Math.abs(leaf.x)).toBeGreaterThan(1.1);
    }
    const overhead = gate.solids.filter((solid) => solid.minY > 0);
    expect(overhead).toHaveLength(1);
    expect(overhead[0]?.minY).toBeGreaterThanOrEqual(2.45);
    expect(overhead[0]?.maxY).toBeGreaterThanOrEqual(gate.bounds.max.y - 1e-6);
    expect(gate.bounds.max.y).toBeGreaterThan(3);
    expect(gate.bounds.max.y).toBeLessThan(3.3);
    // The plank leaves are lower than what blocks.
    const planks = gate.vertices.filter(({ z }) => z > 0.6);
    expect(Math.max(...planks.map(({ y }) => y))).toBeCloseTo(1.7);
    expect(gate.colors.get('brick')?.has(keyOf(PALETTE.white))).toBe(true);
    expect(gate.colors.has('roof')).toBe(true);
  });

  it('of bamboo is as low as a fence: posts and one leaf to jump over', () => {
    const gate = build((world) => {
      addCountryGate(world, { x: 0, z: 0, style: 'bamboo' });
    });
    expect(gate.solids).toHaveLength(3);
    const posts = boxes(gate.solids).filter((solid) => solid.yaw === 0);
    expect(posts).toHaveLength(2);
    for (const post of posts) expect(Math.abs(post.x)).toBeCloseTo(1.1 + COUNTRY_GATE_PILLAR / 2);
    for (const post of posts) expect(post).toMatchObject({ z: 0, halfX: 0.1, halfZ: 0.1, maxY: 1 });
    const [leaf] = boxes(gate.solids).filter((solid) => solid.yaw !== 0);
    expect(leaf?.maxY).toBe(1);
    expect((leaf?.halfX ?? 0) * 2).toBeCloseTo(2.2);
    expect(leaf?.x).toBeLessThan(-1.1);
    expect(gate.bounds.max.y).toBeLessThanOrEqual(1 + LIP);
    expect(gate.colors.has('roof')).toBe(false);
  });

  it('opens into its own yard wherever it is turned', () => {
    // Turned a quarter, the yard is towards +X.
    const { solids } = build((world) => {
      addCountryGate(world, { x: 5, z: -3, yaw: Math.PI / 2 });
    });
    for (const across of [-0.7, 0, 0.7]) {
      for (const through of THROUGH) {
        expect(collide(solids).isCircleFree(5 + through, -3 + across, PLAYER_RADIUS, 0, 2.2)).toBe(
          true,
        );
      }
    }
    const leaves = boxes(solids).filter((solid) => solid.maxY === 2.4);
    expect(leaves).toHaveLength(2);
    expect(leaves.every((leaf) => leaf.x > 5.4)).toBe(true);
  });
});

describe('tea stall', () => {
  const stall = build((world) => {
    addTeaStall(world, { x: 0, z: 0 });
  });
  const [halfX, halfZ] = [TEA_STALL_WIDTH / 2, TEA_STALL_DEPTH / 2];

  it('keeps within its footprint', () => {
    expect(TEA_STALL_WIDTH).toBe(4.2);
    expect(TEA_STALL_DEPTH).toBe(3);
    const { min, max } = stall.bounds;
    expect(min.x).toBeGreaterThanOrEqual(-halfX - 0.03);
    expect(max.x).toBeLessThanOrEqual(halfX + 0.03);
    expect(min.z).toBeGreaterThanOrEqual(-halfZ - 0.03);
    expect(max.z).toBeLessThanOrEqual(halfZ + 0.03);
    for (const solid of stall.solids) {
      const reach =
        solid.kind === 'box' ? [solid.halfX, solid.halfZ] : [solid.radius, solid.radius];
      expect(Math.abs(solid.x) + (reach[0] ?? 0)).toBeLessThanOrEqual(halfX + 1e-9);
      expect(Math.abs(solid.z) + (reach[1] ?? 0)).toBeLessThanOrEqual(halfZ + 1e-9);
    }
  });

  it('is roofed over its whole footprint, high enough to walk under', () => {
    const overhead = boxes(stall.solids).filter((solid) => solid.minY > 0);
    expect(overhead).toHaveLength(1);
    expect(overhead[0]).toMatchObject({ x: 0, z: 0, halfX, halfZ });
    expect(overhead[0]?.minY).toBeGreaterThanOrEqual(2.3);
    expect(overhead[0]?.maxY).toBeGreaterThanOrEqual(stall.bounds.max.y - 1e-6);
    // The thatch slopes down to the front, and no lower than promised.
    const thatch = stall.vertices.filter(({ y }) => y > 2.28);
    const lowest = (from: number, to: number): number =>
      Math.min(...thatch.filter(({ z }) => z >= from && z <= to).map(({ y }) => y));
    expect(lowest(-halfZ - 0.03, -halfZ + 0.1)).toBeGreaterThanOrEqual(2.3 - 1e-4);
    expect(lowest(halfZ - 0.3, halfZ)).toBeGreaterThan(lowest(-halfZ - 0.03, -halfZ + 0.1) + 0.5);
  });

  it('is closed at the back and on one side, and open to the street', () => {
    const walls = boxes(stall.solids).filter((solid) => solid.minY === 0 && solid.maxY >= BLOCKING);
    const [back] = walls.filter((solid) => solid.halfX === halfX);
    expect(back?.z).toBeCloseTo(halfZ - 0.05);
    const [side] = walls.filter((solid) => solid.halfZ === halfZ);
    expect(side?.x).toBeCloseTo(halfX - 0.05);
    // A customer walks in from the street and along the front bench.
    for (const x of [-1.5, -0.3, 0.9, 1.5]) expect(stands(stall.solids, x, -1.05)).toBe(true);
    expect(stands(stall.solids, 1, -0.2)).toBe(true);
    expect(stands(stall.solids, 2.05, 0)).toBe(false);
    expect(stands(stall.solids, 0, 1.45)).toBe(false);
  });

  it('seats its customers on two benches at a low table, beside a water jar', () => {
    const benches = boxes(stall.solids).filter((solid) => solid.maxY === 0.42);
    expect(benches).toHaveLength(2);
    for (const bench of benches) expect(bench.halfX).toBeGreaterThan(0.7);
    const tables = boxes(stall.solids).filter(
      (solid) => solid.minY === 0 && solid.maxY > 0.42 && solid.maxY <= STANDABLE,
    );
    expect(tables).toHaveLength(1);
    const [jar] = cylinders(stall.solids);
    expect(cylinders(stall.solids)).toHaveLength(1);
    expect(jar?.maxY).toBeLessThanOrEqual(STANDABLE);
    expect(stall.colors.get('plain')?.has(keyOf(PALETTE.clayJar))).toBe(true);
    expect(stall.colors.get('plain')?.has(keyOf(PALETTE.thatch))).toBe(true);
  });
});

describe('well', () => {
  const well = build((world) => {
    addWell(world, { x: 2, z: -3 });
  });

  it('has a rim to sit on around a shaft that nobody walks over', () => {
    expect(WELL_RADIUS).toBe(1.25);
    expect(well.solids).toHaveLength(2);
    const [rim, shaft] = cylinders(well.solids);
    expect(rim).toMatchObject({ x: 2, z: -3, radius: 1.25, minY: 0, maxY: 0.7 });
    expect(shaft).toMatchObject({ x: 2, z: -3, radius: 0.95, minY: 0, maxY: 2.6 });
    const collision = collide(well.solids);
    expect(collision.groundHeight(2 + 1.1, -3, 0.1, 1.2)).toBeCloseTo(0.7);
    expect(collision.isCircleFree(2, -3, 0.1, 0.7, 2.2)).toBe(false);
  });

  it('lies on an apron of stone and holds water', () => {
    const flat = well.vertices.filter(({ y }) => y <= 0.05);
    const reach = Math.max(...flat.map(({ x, z }) => Math.hypot(x - 2, z + 3)));
    expect(reach).toBeCloseTo(2, 1);
    expect(well.colors.get('plain')?.has(keyOf(PALETTE.water))).toBe(true);
    expect(well.colors.get('brick')?.has(keyOf(PALETTE.white))).toBe(true);
    // The beam with its bucket spans the shaft, overhead.
    expect(well.bounds.max.y).toBeGreaterThan(2.5);
    expect(well.bounds.max.y).toBeLessThanOrEqual(2.6 + LIP);
  });
});

describe('shrine', () => {
  it('blocks as one box, taller than a player can reach', () => {
    const shrine = build((world) => {
      addShrine(world, { x: 0, z: 0 });
    });
    expect(shrine.solids).toHaveLength(1);
    expect(boxes(shrine.solids)[0]).toMatchObject({
      x: 0,
      z: 0,
      halfX: 0.55,
      halfZ: 0.45,
      minY: 0,
    });
    expect(shrine.bounds.max.y).toBeGreaterThanOrEqual(2.45);
    expect(shrine.bounds.max.y).toBeLessThanOrEqual(2.7);
    expect(shrine.solids[0]?.maxY).toBeGreaterThanOrEqual(shrine.bounds.max.y);
    expect(shrine.colors.has('roof')).toBe(true);
    expect(shrine.colors.get('plain')?.has(keyOf(PALETTE.paperRed))).toBe(true);
  });
});

describe('bamboo bed', () => {
  it('is a low box to jump onto, and nothing of it sticks out', () => {
    const bed = build((world) => {
      addBambooBed(world, { x: 0, z: 0 });
    });
    expect(bed.solids).toEqual([
      { kind: 'box', x: 0, z: 0, halfX: 0.95, halfZ: 0.425, yaw: 0, minY: 0, maxY: 0.42 },
    ]);
    const { min, max } = bed.bounds;
    expect(max.y).toBeCloseTo(0.42);
    expect(Math.max(-min.x, max.x)).toBeLessThanOrEqual(0.95 + 0.04);
    expect(Math.max(-min.z, max.z)).toBeLessThanOrEqual(0.425 + 0.04);
  });
});
