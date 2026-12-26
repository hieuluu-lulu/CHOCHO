import type { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { PALETTE } from '../../src/data/palette';
import { addBicycle } from '../../src/game/world/kit/bicycle';
import { addHouse } from '../../src/game/world/kit/houses';
import { addKiosk, KIOSK_AWNING, KIOSK_DEPTH, KIOSK_WIDTH } from '../../src/game/world/kit/kiosk';
import { addLettering } from '../../src/game/world/kit/lettering';
import { addShadeTree, addTree, SHADE_TREE_RING } from '../../src/game/world/kit/plants';
import {
  addBarrel,
  addCrate,
  addPottedPlant,
  addStoneBench,
  addStool,
} from '../../src/game/world/kit/props';
import { addUtilityPole } from '../../src/game/world/kit/utilities';
import { addLowWall, addWall } from '../../src/game/world/kit/walls';
import type { WorldBuilder } from '../../src/game/world/WorldBuilder';
import {
  BLOCKING,
  boxes,
  build,
  cylinders,
  keyOf,
  largestLip,
  LIP,
  REACH,
  STANDABLE,
  type Built,
} from './kitChecks';

const HOUSE = { x: 0, z: 0, width: 6, depth: 7, wall: PALETTE.wallMint } as const;

/** Every piece of the kit that has collision, as the neighbourhood uses it. */
const SOLID_PIECES: Readonly<Record<string, (world: WorldBuilder) => void>> = {
  wall: (world) => {
    addWall(world, { x: 0, z: 0, sizeX: 6, sizeZ: 0.3, height: 2.6 });
  },
  'low wall': (world) => {
    addLowWall(world, { x: 0, z: 0, sizeX: 4, sizeZ: 0.4 });
  },
  'gable house': (world) => {
    addHouse(world, { ...HOUSE, floors: 2, roof: 'gable', solid: true });
  },
  'flat house': (world) => {
    addHouse(world, { ...HOUSE, yaw: Math.PI / 2, floors: 1, roof: 'flat', solid: true });
  },
  kiosk: (world) => {
    addKiosk(world, { x: 0, z: 0 });
  },
  bicycle: (world) => {
    addBicycle(world, { x: 0, z: 0, color: PALETTE.accentTurquoise });
  },
  tree: (world) => {
    addTree(world, { x: 0, z: 0, scale: 1.5, solid: true });
  },
  'shade tree': (world) => {
    addShadeTree(world, { x: 0, z: 0 });
  },
  crate: (world) => {
    addCrate(world, { x: 0, z: 0, size: 0.9 });
  },
  barrel: (world) => {
    addBarrel(world, { x: 0, z: 0 });
  },
  'potted plant': (world) => {
    addPottedPlant(world, { x: 0, z: 0, kind: 'spiky' });
  },
  stool: (world) => {
    addStool(world, { x: 0, z: 0, color: PALETTE.plasticRed });
  },
  'stone bench': (world) => {
    addStoneBench(world, { x: 0, z: 0 });
  },
  'utility pole': (world) => {
    addUtilityPole(world, { x: 0, z: 0, solid: true });
  },
};
/** Pieces from before the neighbourhood, whose looks are not held to the lip rule here. */
const OLDER_PIECES = ['crate', 'barrel', 'potted plant', 'stool', 'stone bench', 'utility pole'];

describe('kit collision', () => {
  it.each(Object.keys(SOLID_PIECES))(
    'of the %s can be stood on or keeps the player out',
    (name) => {
      const { solids } = build(SOLID_PIECES[name] ?? (() => undefined));
      expect(solids.length).toBeGreaterThan(0);
      for (const solid of solids) {
        const fromTheGround = solid.minY === 0;
        const ok = !fromTheGround || solid.maxY <= STANDABLE || solid.maxY >= BLOCKING;
        expect(ok, `${name}: top at ${String(solid.maxY)}`).toBe(true);
      }
    },
  );

  it.each(Object.keys(SOLID_PIECES).filter((name) => !OLDER_PIECES.includes(name)))(
    'of the %s covers what can be touched',
    (name) => {
      const piece = build(SOLID_PIECES[name] ?? (() => undefined));
      expect(largestLip(piece)).toBeLessThanOrEqual(LIP + 1e-4);
    },
  );
});

describe('walls and fences', () => {
  it('tints a wall, and limewashes it by default', () => {
    const wall = { x: 0, z: 0, sizeX: 4, sizeZ: 0.3, height: 2.4 };
    const plain = build((world) => {
      addWall(world, wall);
    });
    const pink = build((world) => {
      addWall(world, { ...wall, color: PALETTE.wallPink });
    });
    expect(plain.colors.get('plaster')?.has(keyOf(PALETTE.limewash))).toBe(true);
    expect(pink.colors.get('plaster')?.has(keyOf(PALETTE.wallPink))).toBe(true);
    expect(pink.colors.get('plaster')?.has(keyOf(PALETTE.limewash))).toBe(false);
    expect(pink.solids).toEqual(plain.solids);
  });

  it('builds a low wall with a flat top to stand on', () => {
    const { solids, triangles, bounds } = build((world) => {
      addLowWall(world, { x: 2, z: 5, sizeX: 0.4, sizeZ: 3 });
    });
    expect(triangles).toBeLessThanOrEqual(40);
    expect(solids).toEqual([
      { kind: 'box', x: 2, z: 5, halfX: 0.2, halfZ: 1.5, yaw: 0, minY: 0, maxY: 0.55 },
    ]);
    expect(bounds.max.y).toBeCloseTo(0.55);
    expect(bounds.min.z).toBeCloseTo(5 - 1.5 - 0.04);
  });
});

describe('house', () => {
  it('is backdrop unless asked to be solid', () => {
    const backdrop = build((world) => {
      addHouse(world, { ...HOUSE, floors: 2, roof: 'gable' });
    });
    const solid = build((world) => {
      addHouse(world, { ...HOUSE, floors: 2, roof: 'gable', solid: true });
    });
    expect(backdrop.solids).toEqual([]);
    expect(solid.triangles).toBe(backdrop.triangles);
  });

  it('blocks as its body up to the roof, its door step and its balconies', () => {
    const floors = 3;
    const { solids, bounds } = build((world) => {
      addHouse(world, { ...HOUSE, floors, roof: 'gable', solid: true });
    });
    const [body, step, ...balconies] = boxes(solids);
    const ridge = floors * 2.9 + 1.2 + HOUSE.depth * 0.12;
    expect(body).toMatchObject({ x: 0, z: 0, halfX: 3, halfZ: 3.5, minY: 0 });
    expect(body?.maxY).toBeCloseTo(ridge);
    expect(bounds.max.y).toBeGreaterThan(ridge);
    expect(bounds.max.y).toBeLessThan(ridge + 0.3);

    // The step lies in front of the door and is low enough to walk onto.
    expect(step?.maxY).toBeCloseTo(0.14);
    expect((step?.z ?? 0) + (step?.halfZ ?? 0)).toBeLessThan(-3.5 + 0.01);
    expect(balconies).toHaveLength(floors - 1);
    balconies.forEach((balcony, index) => {
      expect(balcony.minY).toBeCloseTo((index + 1) * 2.9 - 0.12);
      expect(balcony.maxY).toBeCloseTo((index + 1) * 2.9 + 0.94);
      expect(balcony.z - balcony.halfZ).toBeCloseTo(-3.5 - 0.845);
    });
  });

  it('blocks a flat roof up to the top of its parapet', () => {
    const { solids } = build((world) => {
      addHouse(world, { ...HOUSE, floors: 1, roof: 'flat', solid: true });
    });
    expect(solids).toHaveLength(2);
    expect(solids[0]?.maxY).toBeCloseTo(2.9 + 0.55 + 0.09);
  });
});

describe('kiosk', () => {
  const kiosk = build((world) => {
    addKiosk(world, { x: 0, z: 0 });
  });
  const [body, awning] = boxes(kiosk.solids);
  const front = -KIOSK_DEPTH / 2;

  it('stays within budget', () => {
    expect(kiosk.triangles).toBeGreaterThan(1200);
    expect(kiosk.triangles).toBeLessThanOrEqual(2800);
  });

  it('blocks as one body and an awning overhead', () => {
    expect(kiosk.solids).toHaveLength(2);
    expect(body).toMatchObject({ x: 0, z: 0, halfX: KIOSK_WIDTH / 2, halfZ: KIOSK_DEPTH / 2 });
    expect(body).toMatchObject({ yaw: 0, minY: 0 });
    expect(body?.maxY).toBeGreaterThanOrEqual(2.7);
    expect(kiosk.bounds.max.y).toBeLessThanOrEqual((body?.maxY ?? 0) + 1e-6);

    expect(awning?.z).toBeCloseTo(front - KIOSK_AWNING / 2);
    expect(awning?.halfZ).toBeCloseTo(KIOSK_AWNING / 2);
    expect(awning?.halfX).toBeGreaterThanOrEqual(KIOSK_WIDTH / 2);
    expect(awning?.minY).toBeGreaterThanOrEqual(2.3);
  });

  it('hangs its awning over the street and nothing else', () => {
    const street = kiosk.vertices.filter(({ z }) => z < front - LIP - 0.01);
    expect(street.length).toBeGreaterThan(100);
    expect(Math.min(...street.map(({ y }) => y))).toBeGreaterThanOrEqual(awning?.minY ?? Infinity);
    // Beyond the eaves of the roof there is only the awning, inside its slab.
    const beyondEaves = street.filter(({ z }) => z < front - 0.16);
    expect(beyondEaves.length).toBeGreaterThan(100);
    expect(Math.max(...beyondEaves.map(({ y }) => y))).toBeLessThanOrEqual(awning?.maxY ?? 0);
    expect(Math.max(...beyondEaves.map(({ x }) => Math.abs(x)))).toBeLessThanOrEqual(
      (awning?.halfX ?? 0) + 1e-6,
    );
    expect(kiosk.bounds.min.z).toBeGreaterThanOrEqual(front - KIOSK_AWNING - 0.02);
    expect(kiosk.bounds.min.z).toBeLessThan(front - KIOSK_AWNING + 0.1);
  });

  it('turns with its place', () => {
    const turned = build((world) => {
      addKiosk(world, { x: 10, z: 4, yaw: Math.PI / 2 });
    });
    // A quarter turn puts the front, and the awning beyond it, towards -X.
    expect(turned.bounds.min.x).toBeCloseTo(10 + kiosk.bounds.min.z);
    expect(boxes(turned.solids)[1]?.x).toBeCloseTo(10 + front - KIOSK_AWNING / 2);
  });
});

describe('lettering', () => {
  const letter = (text: string, x = 0, height = 1): Built =>
    build((world) => {
      world.place({}, (prop) => {
        addLettering(prop, text, { x, y: 2, z: -1, height, color: PALETTE.gold, depth: 0.05 });
      });
    });

  it('spells the shop sign with one box per stroke', () => {
    const { triangles, bounds, solids } = letter('TẠP HÓA', 0, 0.4);
    // T 2, Ạ 4, P 4, H 3, Ó 5, A 3.
    expect(triangles).toBe(21 * 12);
    expect(solids).toEqual([]);
    // Capitals stand on the baseline; the dot hangs below it and the accent rises above.
    expect(bounds.min.y).toBeLessThan(2 - 0.05);
    expect(bounds.min.y).toBeGreaterThan(2 - 0.2);
    expect(bounds.max.y).toBeGreaterThan(2.4 + 0.05);
    expect(bounds.max.y).toBeLessThan(2.4 + 0.25);
    // Raised from the face towards the reader.
    expect(bounds.max.z).toBeCloseTo(-1);
    expect(bounds.min.z).toBeCloseTo(-1.05);
  });

  it('is centred and as tall as asked', () => {
    const { bounds } = letter('HOH', 3, 0.5);
    expect((bounds.min.x + bounds.max.x) / 2).toBeCloseTo(3);
    expect(bounds.min.y).toBeCloseTo(2);
    expect(bounds.max.y).toBeCloseTo(2.5);
    const sign = letter('TẠP HÓA', -2, 0.4).bounds;
    expect((sign.min.x + sign.max.x) / 2).toBeCloseTo(-2, 1);
  });

  it('reads from left to right for someone in front of it, which is towards -X', () => {
    const middle = ({ bounds }: Built): number => (bounds.min.x + bounds.max.x) / 2;
    expect(middle(letter('T '))).toBeGreaterThan(middle(letter(' T')) + 0.2);
    // The stem of a P is on the reader's left; below its bowl there is nothing else.
    const foot = letter('P').vertices.filter(({ y }) => y < 2.3);
    expect(foot.length).toBeGreaterThan(0);
    expect(foot.every(({ x }) => x > 0)).toBe(true);
    // The accent of an Ó leans up to the reader's right.
    const accent = letter('Ó').vertices.filter(({ y }) => y > 3.05);
    const highest = accent.reduce((top, vertex) => (vertex.y > top.y ? vertex : top));
    const lowest = accent.reduce((low, vertex) => (vertex.y < low.y ? vertex : low));
    expect(highest.x).toBeLessThan(lowest.x);
  });

  it('takes accents written either way and refuses letters it cannot draw', () => {
    expect(letter('Ạ').triangles).toBe(letter('Ạ').triangles);
    expect(letter('Ạ').triangles).toBe(letter('A').triangles + 12);
    expect(() => letter('TẠP HÓA Z')).toThrow('No letter shape for "Z"');
  });
});

describe('bicycle', () => {
  const bicycle = build((world) => {
    addBicycle(world, { x: 0, z: 0, color: PALETTE.plasticBlue });
  });

  it('stays within budget and is painted as asked', () => {
    expect(bicycle.triangles).toBeGreaterThan(400);
    expect(bicycle.triangles).toBeLessThanOrEqual(1000);
    expect(bicycle.colors.get('plain')?.has(keyOf(PALETTE.plasticBlue))).toBe(true);
  });

  it('blocks as a box that can be jumped onto, and fits into it', () => {
    expect(bicycle.solids).toEqual([
      { kind: 'box', x: 0, z: 0, halfX: 0.25, halfZ: 0.875, yaw: 0, minY: 0, maxY: 1 },
    ]);
    const { min, max } = bicycle.bounds;
    // But for the rubber of its grips, which reaches 2 mm higher.
    expect(max.y).toBeLessThanOrEqual(1.005);
    expect(max.y).toBeGreaterThan(0.95);
    expect(min.y).toBeGreaterThan(-0.03);
    expect(max.z - min.z).toBeGreaterThan(1.74);
    expect(max.z - min.z).toBeLessThan(1.8);
  });

  it('points its front wheel towards -Z and leans on its stand', () => {
    const handlebar = bicycle.vertices.filter(({ y }) => y > 0.96);
    expect(handlebar.length).toBeGreaterThan(0);
    expect(handlebar.every(({ z }) => z < 0)).toBe(true);
    // It leans to its left, which is -X, so that is where it reaches furthest.
    expect(-bicycle.bounds.min.x).toBeGreaterThan(bicycle.bounds.max.x + 0.1);
  });
});

describe('trees', () => {
  it('keeps the old tree as decoration', () => {
    const tree = build((world) => {
      addTree(world, { x: 0, z: 0, scale: 1 });
    });
    expect(tree.solids).toEqual([]);
    // Its crown hangs low, which is why it stands out of reach.
    const leaves = tree.vertices.filter(({ x, z }) => Math.hypot(x, z) > 0.25);
    expect(Math.min(...leaves.map(({ y }) => y))).toBeLessThan(REACH);
    expect(tree.bounds.max.y).toBeGreaterThan(4);
  });

  it.each([1.5, 1.7, 2, 2.4])('keeps the leaves of a street tree of scale %d overhead', (scale) => {
    const { solids, vertices } = build((world) => {
      addTree(world, { x: 0, z: 0, scale, solid: true });
    });
    const [trunk] = cylinders(solids);
    expect(solids).toHaveLength(1);
    expect(trunk?.radius).toBeCloseTo(0.2 * scale);
    expect(trunk?.maxY).toBeGreaterThanOrEqual(BLOCKING);
    const leaves = vertices.filter(({ x, z }) => Math.hypot(x, z) > 0.2 * scale + 0.01);
    expect(leaves.length).toBeGreaterThan(300);
    expect(Math.min(...leaves.map(({ y }) => y))).toBeGreaterThanOrEqual(REACH);
  });

  it('builds the shade tree within budget', () => {
    const { triangles, bounds } = build((world) => {
      addShadeTree(world, { x: 0, z: 0 });
    });
    expect(triangles).toBeGreaterThan(800);
    expect(triangles).toBeLessThanOrEqual(2000);
    expect(bounds.max.y).toBeGreaterThan(8.5);
    expect(bounds.max.y).toBeLessThan(9.6);
  });

  it('gives the shade tree a seat to stand on, a trunk and a crown that stops the camera', () => {
    const { solids, vertices } = build((world) => {
      addShadeTree(world, { x: 7, z: -4 });
    });
    const [seat, trunk, crown] = cylinders(solids);
    expect(solids).toHaveLength(3);
    expect(seat).toEqual({
      kind: 'cylinder',
      x: 7,
      z: -4,
      radius: SHADE_TREE_RING,
      minY: 0,
      maxY: 0.5,
    });
    expect(trunk).toMatchObject({ x: 7, z: -4, minY: 0, maxY: 4.2 });
    expect(trunk?.radius).toBeGreaterThan(0.4);
    expect(trunk?.radius).toBeLessThan(0.5);
    expect(crown).toMatchObject({ x: 7, z: -4, minY: 4.2 });
    expect(crown?.radius).toBeGreaterThan(4);

    const fromTrunk = ({ x, z }: Vector3): number => Math.hypot(x - 7, z + 4);
    // The seat is as wide as its solid, give or take its corners.
    const seatReach = Math.max(...vertices.filter(({ y }) => y < 0.6).map(fromTrunk));
    expect(seatReach).toBeGreaterThan(SHADE_TREE_RING);
    expect(seatReach).toBeLessThan(SHADE_TREE_RING + 0.05);
    // Away from the trunk there is nothing between the seat and the underside of the crown.
    const hanging = vertices.filter((vertex) => fromTrunk(vertex) > 0.8 && vertex.y > 0.6);
    expect(hanging.length).toBeGreaterThan(1000);
    expect(Math.min(...hanging.map(({ y }) => y))).toBeGreaterThanOrEqual(4.2);
    expect(Math.max(...vertices.map(({ y }) => y))).toBeLessThanOrEqual(crown?.maxY ?? 0);
  });
});
