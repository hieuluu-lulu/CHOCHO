import { Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { addCommunalHouse, COMMUNAL_HOUSE_WIDTH } from '../../src/game/world/kit/communalHouse';
import { addFestivalFlag, addIncenseUrn, addStele } from '../../src/game/world/kit/festival';
import {
  addMarketStall,
  MARKET_STALL_DEPTH,
  MARKET_STALL_WIDTH,
  type StallGoods,
} from '../../src/game/world/kit/marketStall';
import { addBambooGoal, addPitchLines } from '../../src/game/world/kit/playground';
import {
  addBoat,
  addFishRack,
  addJetty,
  addReeds,
  JETTY_HEIGHT,
} from '../../src/game/world/kit/riverside';
import { addMarketArch, addSignpost } from '../../src/game/world/kit/signs';
import { WorldBuilder } from '../../src/game/world/WorldBuilder';
import { createFakeMaterials } from './fakeAssets';
import { BLOCKING, build, REACH, STANDABLE } from './kitChecks';

const GOODS: readonly StallGoods[] = [
  'fruit',
  'greens',
  'pots',
  'cloth',
  'toys',
  'fish',
  'repairs',
];

/** Every piece that somebody can walk up to, with the most triangles it may cost. */
const PIECES: Readonly<Record<string, readonly [(world: WorldBuilder) => void, number]>> = {
  'the communal house': [
    (world) => {
      addCommunalHouse(world, {});
    },
    2100,
  ],
  'the festival flag': [
    (world) => {
      addFestivalFlag(world, {});
    },
    300,
  ],
  'the incense burner': [
    (world) => {
      addIncenseUrn(world, {});
    },
    500,
  ],
  'the stele': [
    (world) => {
      addStele(world, {});
    },
    200,
  ],
  'a jetty': [
    (world) => {
      addJetty(world, { length: 6 });
    },
    700,
  ],
  'a boat ashore': [
    (world) => {
      addBoat(world, { solid: true });
    },
    400,
  ],
  'the fish rack': [
    (world) => {
      addFishRack(world, {});
    },
    400,
  ],
  'a goal': [
    (world) => {
      addBambooGoal(world, {});
    },
    400,
  ],
  'the signpost': [
    (world) => {
      addSignpost(world, {
        arms: [
          { text: 'SÔNG', towards: 'left' },
          { text: 'CHỢ', towards: 'right' },
        ],
      });
    },
    900,
  ],
  'the market arch': [
    (world) => {
      addMarketArch(world, { width: 5, text: 'CHỢ' });
    },
    900,
  ],
  ...Object.fromEntries(
    GOODS.map((goods) => [
      `a stall with ${goods}`,
      [
        (world: WorldBuilder) => {
          addMarketStall(world, { awning: '#C8402F', goods });
        },
        2200,
      ] as const,
    ]),
  ),
};

describe.each(Object.entries(PIECES))('%s', (_name, [place, budget]) => {
  const piece = build(place);

  it('blocks only with what can be stood on or keeps everybody out', () => {
    expect(piece.solids.length).toBeGreaterThan(0);
    for (const solid of piece.solids) {
      // What hangs overhead starts above a jumping head and ends well above it.
      if (solid.minY >= REACH) continue;
      const fine = solid.maxY <= STANDABLE || solid.maxY >= BLOCKING;
      expect(fine, `a solid up to ${String(solid.maxY)} m`).toBe(true);
    }
  });

  it('stands on the ground and stays within its budget of triangles', () => {
    expect(piece.triangles).toBeGreaterThan(20);
    expect(piece.triangles).toBeLessThanOrEqual(budget);
    expect(piece.bounds.min.y).toBeGreaterThan(-0.5);
    expect(piece.bounds.min.y).toBeLessThan(0.05);
  });
});

describe('the lines of the field', () => {
  it('lie flat on the grass and are in nobody’s way', () => {
    const { solids, bounds, triangles } = build((world) => {
      addPitchLines(world, { x: 0, north: -10, south: 10, halfWidth: 5 });
    });
    expect(solids).toHaveLength(0);
    expect(bounds.max.y).toBeLessThan(0.1);
    expect(triangles).toBeLessThanOrEqual(500);
  });
});

describe('a market stall', () => {
  it('keeps to its footprint below the awning, and closes the seller in behind mats', () => {
    for (const goods of GOODS) {
      const { vertices, solids } = build((world) => {
        addMarketStall(world, { awning: '#C8402F', goods });
      });
      const low = vertices.filter(({ y }) => y < REACH);
      expect(Math.max(...low.map(({ x }) => Math.abs(x)))).toBeLessThanOrEqual(
        MARKET_STALL_WIDTH / 2 + 0.01,
      );
      expect(Math.max(...low.map(({ z }) => Math.abs(z)))).toBeLessThanOrEqual(
        MARKET_STALL_DEPTH / 2 + 0.16,
      );
      // A full mat across the back, and a low one each side that a dog does not get over.
      expect(solids.filter(({ maxY }) => maxY >= BLOCKING).length).toBeGreaterThanOrEqual(5);
      expect(solids.filter(({ maxY }) => maxY === 1).length).toBe(2);
    }
  });

  it('sells something different with every kind of goods', () => {
    const counts = GOODS.map(
      (goods) =>
        build((world) => {
          addMarketStall(world, { awning: '#C8402F', goods });
        }).triangles,
    );
    expect(new Set(counts).size).toBe(GOODS.length);
  });
});

describe('the communal house', () => {
  it('has a platform low enough to walk onto, across its whole front', () => {
    const { solids } = build((world) => {
      addCommunalHouse(world, {});
    });
    const walkable = solids.filter(({ maxY }) => maxY <= 0.3);
    expect(walkable.length).toBe(2);
    expect(Math.max(...walkable.map(({ maxY }) => maxY))).toBeCloseTo(0.28);
    const widest = Math.max(
      ...walkable.map((solid) => (solid.kind === 'box' ? solid.halfX * 2 : 0)),
    );
    expect(widest).toBeGreaterThan(COMMUNAL_HOUSE_WIDTH);
  });
});

describe('by the water', () => {
  it('lets nobody off the sides or the end of a jetty, but onto it from the bank', () => {
    const { solids } = build((world) => {
      addJetty(world, { length: 6, width: 2.4 });
    });
    const deck = solids.find(({ maxY, unseen }) => maxY === JETTY_HEIGHT && unseen !== true);
    expect(deck).toMatchObject({ kind: 'box', halfX: 1.2, halfZ: 3 });
    const rails = solids.filter(({ unseen }) => unseen === true);
    expect(rails).toHaveLength(3);
    // Nothing across the near end.
    expect(rails.every((rail) => rail.z < -2.9 || Math.abs(rail.x) > 1.2)).toBe(true);
  });

  it('has boats that are dry inside: boards above the water, and closed at both ends', () => {
    const length = 4.4;
    const world = new WorldBuilder();
    addBoat(world, { length });
    const boat = world.build('boat', createFakeMaterials());
    boat.updateMatrixWorld(true);
    const ray = new Raycaster();
    const hit = (from: Vector3, to: Vector3): Vector3 | undefined => {
      ray.set(from, to);
      return ray.intersectObject(boat, true)[0]?.point;
    };
    const down = new Vector3(0, -1, 0);
    for (let along = -0.46; along <= 0.46; along += 0.04) {
      for (const side of [-0.15, 0, 0.15]) {
        const floor = hit(new Vector3(side, 2, along * length), down);
        expect(floor?.y, `${along.toFixed(2)}, ${String(side)}`).toBeGreaterThan(0.05);
      }
    }
    // From the middle, over the boards and under the thwarts, there is no way out.
    for (const out of [-1, 1]) {
      const end = hit(new Vector3(0, 0.2, 0), new Vector3(0, 0, out));
      expect(Math.abs(end?.z ?? Infinity)).toBeLessThanOrEqual(length / 2 + 0.01);
    }
  });

  it('has reeds and floating boats that are in the way of nobody', () => {
    expect(
      build((world) => {
        addReeds(world, {});
      }).solids,
    ).toEqual([]);
    expect(
      build((world) => {
        addBoat(world, {});
      }).solids,
    ).toEqual([]);
    expect(
      build((world) => {
        addBoat(world, { solid: true });
      }).solids,
    ).toHaveLength(1);
  });
});

describe('signs', () => {
  it('say what they are given, and refuse a letter they have no shape for', () => {
    const arch = (text: string) =>
      build((world) => {
        addMarketArch(world, { width: 5, text });
      });
    expect(arch('CHỢ').triangles).toBeGreaterThan(arch('').triangles);
    expect(arch('CHỢ QUÊ').triangles).toBeGreaterThan(arch('CHỢ').triangles);
    expect(() => arch('CHỢ ♥')).toThrow(/No letter shape/);
  });

  it('hang their boards above the head of whoever jumps past', () => {
    const { solids, vertices } = build((world) => {
      addSignpost(world, { arms: [{ text: 'CHỢ', towards: 'right' }] });
    });
    expect(solids).toHaveLength(1);
    const boards = vertices.filter(({ x }) => Math.abs(x) > 0.3);
    expect(Math.min(...boards.map(({ y }) => y))).toBeGreaterThanOrEqual(REACH);
  });
});
