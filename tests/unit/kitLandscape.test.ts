import { Mesh, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { PALETTE } from '../../src/data/palette';
import { CollisionWorld } from '../../src/game/physics/CollisionWorld';
import { addBambooClump, addBambooHedge } from '../../src/game/world/kit/bamboo';
import { addClayJar, addDryingTray, addHaystack } from '../../src/game/world/kit/farmyard';
import { addBambooFence, addHedge } from '../../src/game/world/kit/hedges';
import { addArecaPalm } from '../../src/game/world/kit/palms';
import { addShadeTree } from '../../src/game/world/kit/plants';
import { addLotusPond, POND_KERB } from '../../src/game/world/kit/pond';
import { WorldBuilder } from '../../src/game/world/WorldBuilder';
import { createFakeMaterials } from './fakeAssets';
import {
  BLOCKING,
  BOUNDS,
  boxes,
  build,
  colorKey,
  cylinders,
  keyOf,
  largestLip,
  LIP,
  REACH,
  STANDABLE,
  type Built,
} from './kitChecks';

type Place = (world: WorldBuilder) => void;

/** Something flat on the ground, up to this height, is walked over and needs no solid. */
const FLAT = 0.12;
/** A player's radius, and the height range of a body standing on something low. */
const BODY = { radius: 0.32, from: 0.33, to: 1.9 };

/**
 * Every corner of a piece and points all along its edges, so that a long thin part is checked
 * where it passes through reach, not only where it begins and ends.
 */
function surface({ vertices }: Pick<Built, 'vertices'>, above = 0): Vector3[] {
  const points: Vector3[] = [];
  for (let i = 0; i + 2 < vertices.length; i += 3) {
    const corners = [vertices[i], vertices[i + 1], vertices[i + 2]];
    corners.forEach((from, index) => {
      const to = corners[(index + 1) % 3];
      if (!from || !to) return;
      const steps = Math.max(Math.ceil(from.distanceTo(to) / 0.1), 1);
      for (let step = 0; step < steps; step += 1) {
        points.push(new Vector3().lerpVectors(from, to, step / steps));
      }
    });
  }
  return points.filter(({ y }) => y > above);
}

/** How far a piece sticks out of its solids anywhere within reach, flat things on the ground aside. */
function lipOf(piece: Built): number {
  return largestLip({ solids: piece.solids, vertices: surface(piece, FLAT) });
}

/** The corners of a piece that carry one of the given colours. */
function painted(place: Place, ...hexes: readonly string[]): Vector3[] {
  const world = new WorldBuilder();
  place(world);
  const wanted = new Set(hexes.map(keyOf));
  const found: Vector3[] = [];
  world.build('piece', createFakeMaterials()).traverse((object) => {
    if (!(object instanceof Mesh)) return;
    const { geometry } = object as Mesh;
    const positions = geometry.getAttribute('position');
    const tints = geometry.getAttribute('color');
    for (let i = 0; i < positions.count; i += 1) {
      if (!wanted.has(colorKey(tints.getX(i), tints.getY(i), tints.getZ(i)))) continue;
      found.push(new Vector3().fromBufferAttribute(positions, i));
    }
  });
  return found;
}

const lowest = (points: readonly Vector3[]): number => Math.min(...points.map(({ y }) => y));
const highest = (points: readonly Vector3[]): number => Math.max(...points.map(({ y }) => y));
const widest = (points: readonly Vector3[], x = 0, z = 0): number =>
  Math.max(...points.map((point) => Math.hypot(point.x - x, point.z - z)));
const colorsOf = ({ colors }: Built): Set<string> =>
  new Set([...colors.values()].flatMap((seen) => [...seen]));
/** A piece's corners as numbers relative to where it stands, to compare two builds. */
const shapeOf = ({ vertices }: Built, x = 0, z = 0): number[] =>
  vertices.flatMap((vertex) => [vertex.x - x, vertex.y, vertex.z - z]);
/** Whether two builds are the same shape, give or take the rounding of moving them. */
const alike = (one: readonly number[], other: readonly number[]): boolean =>
  one.length === other.length &&
  one.every((value, i) => Math.abs(value - (other[i] ?? NaN)) < 1e-3);

/** Every piece with collision, as a village uses it. */
const SOLID_PIECES: Readonly<Record<string, Place>> = {
  'bamboo clump': (world) => {
    addBambooClump(world, { x: 0, z: 0 });
  },
  'small bamboo clump': (world) => {
    addBambooClump(world, { x: 2, z: 1, scale: 0.7 });
  },
  'large bamboo clump': (world) => {
    addBambooClump(world, { x: -3, z: 4, scale: 1.4, yaw: 1 });
  },
  'bamboo hedge': (world) => {
    addBambooHedge(world, { x: 0, z: 0, sizeX: 12, sizeZ: 1.6 });
  },
  'thin bamboo hedge along Z': (world) => {
    addBambooHedge(world, { x: 5, z: -3, sizeX: 0.8, sizeZ: 9 });
  },
  'areca palm': (world) => {
    addArecaPalm(world, { x: 0, z: 0 });
  },
  'short areca palm': (world) => {
    addArecaPalm(world, { x: 1, z: 1, height: 4.5, yaw: 2 });
  },
  hedge: (world) => {
    addHedge(world, { x: 0, z: 0, sizeX: 6, sizeZ: 0.5 });
  },
  'hedge along Z': (world) => {
    addHedge(world, { x: 3, z: 2, sizeX: 0.5, sizeZ: 4.4, height: 0.8 });
  },
  'bamboo fence': (world) => {
    addBambooFence(world, { x: 0, z: 0, sizeX: 6, sizeZ: 0.2 });
  },
  'bamboo fence along Z': (world) => {
    addBambooFence(world, { x: -2, z: 5, sizeX: 0.2, sizeZ: 3.3, height: 1.1 });
  },
  haystack: (world) => {
    addHaystack(world, { x: 0, z: 0 });
  },
  'big haystack': (world) => {
    addHaystack(world, { x: 4, z: -4, scale: 1.3 });
  },
  'clay jar': (world) => {
    addClayJar(world, { x: 0, z: 0 });
  },
  'open clay jar': (world) => {
    addClayJar(world, { x: 1, z: 2, lid: false });
  },
  'lotus pond': (world) => {
    addLotusPond(world, { x: 0, z: 0, sizeX: 10, sizeZ: 8 });
  },
  'lotus pond with a jetty': (world) => {
    addLotusPond(world, { x: 2, z: -3, sizeX: 7, sizeZ: 9, jetty: 'east' });
  },
  banyan: (world) => {
    addShadeTree(world, { x: 0, z: 0, banyan: true });
  },
};

describe('landscape collision', () => {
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

  it.each(Object.keys(SOLID_PIECES))('of the %s covers what can be touched', (name) => {
    expect(lipOf(build(SOLID_PIECES[name] ?? (() => undefined)))).toBeLessThanOrEqual(LIP + 1e-4);
  });
});

describe('bamboo clump', () => {
  const leaves = [PALETTE.bambooLeaf, PALETTE.leafLight];

  it('blocks the way with one cylinder that follows its scale', () => {
    const { solids } = build((world) => {
      addBambooClump(world, { x: 3, z: -2, yaw: 1, scale: 1.2 });
    });
    expect(solids).toEqual([{ kind: 'cylinder', x: 3, z: -2, radius: 0.6, minY: 0, maxY: 6 }]);
  });

  it('is the same clump without collision as decoration', () => {
    const solid = build((world) => {
      addBambooClump(world, { x: 1, z: 1 });
    });
    const decoration = build((world) => {
      addBambooClump(world, { x: 1, z: 1, solid: false });
    });
    expect(decoration.solids).toEqual([]);
    expect(alike(shapeOf(decoration), shapeOf(solid))).toBe(true);
  });

  it.each([0.7, 1, 1.4])('at scale %d stays within budget, reach and height', (scale) => {
    for (let seed = 1; seed <= 40; seed += 1) {
      const place: Place = (world) => {
        addBambooClump(world, { x: 0, z: 0, scale, seed });
      };
      const clump = build(place);
      expect(clump.triangles).toBeGreaterThan(200);
      expect(clump.triangles).toBeLessThanOrEqual(280);
      expect(lipOf(clump)).toBeLessThanOrEqual(LIP + 1e-4);
      expect(lowest(painted(place, ...leaves))).toBeGreaterThanOrEqual(2.6);
      // Culms of 6 to 8.5 m, and leaves that hang from their tips rather than stand on them.
      expect(clump.bounds.max.y).toBeGreaterThan(6 * scale);
      expect(clump.bounds.max.y).toBeLessThan(9.1 * scale);
    }
  });

  it('grows six to eight culms in both colours of cane', () => {
    const counts = new Set<number>();
    for (let seed = 1; seed <= 40; seed += 1) {
      const canes = painted(
        (world) => {
          addBambooClump(world, { x: 0, z: 0, seed });
        },
        PALETTE.bamboo,
        PALETTE.bambooOld,
      );
      // A culm is a five-sided and a three-sided tube: 16 triangles.
      counts.add(canes.length / 3 / 16);
    }
    expect([...counts].sort()).toEqual([6, 7, 8]);
  });

  it('looks the same every time, and different elsewhere or with another seed', () => {
    const at = (x: number, seed?: number): number[] =>
      shapeOf(
        build((world) => {
          addBambooClump(world, { x, z: 0, ...(seed === undefined ? {} : { seed }) });
        }),
        x,
      );
    expect(alike(at(0), at(0))).toBe(true);
    expect(alike(at(4), at(0))).toBe(false);
    expect(alike(at(4, 7), at(0, 7))).toBe(true);
    expect(alike(at(0, 8), at(0, 7))).toBe(false);
  });
});

describe('bamboo hedge', () => {
  const leaves = [PALETTE.bambooLeaf, PALETTE.leafLight];
  const growth = [PALETTE.deepFoliage, PALETTE.moss];

  it('blocks its footprint as one box, along X or along Z', () => {
    const alongX = build((world) => {
      addBambooHedge(world, { x: 2, z: -5, sizeX: 12, sizeZ: 1.6 });
    });
    expect(alongX.solids).toEqual([
      { kind: 'box', x: 2, z: -5, halfX: 6, halfZ: 0.8, yaw: 0, minY: 0, maxY: 6 },
    ]);
    const alongZ = build((world) => {
      addBambooHedge(world, { x: -21, z: -23, sizeX: 1.5, sizeZ: 40 });
    });
    expect(alongZ.solids).toEqual([
      { kind: 'box', x: -21, z: -23, halfX: 0.75, halfZ: 20, yaw: 0, minY: 0, maxY: 6 },
    ]);
  });

  it.each([4, 12, 40])('of %d m stays within budget and inside its footprint', (length) => {
    for (const [sizeX, sizeZ] of [
      [length, 1.6],
      [1, length],
    ] as const) {
      const place: Place = (world) => {
        addBambooHedge(world, { x: 0, z: 0, sizeX, sizeZ });
      };
      const hedge = build(place);
      expect(hedge.triangles).toBeGreaterThan(100 * length);
      expect(hedge.triangles).toBeLessThanOrEqual(200 * length);
      expect(lipOf(hedge)).toBeLessThanOrEqual(LIP + 1e-4);
      expect(lowest(painted(place, ...leaves))).toBeGreaterThanOrEqual(2.6);
      expect(hedge.bounds.max.y).toBeGreaterThan(7);

      // The undergrowth fills the footprint from face to face and end to end, knee to waist high.
      const skirt = painted(place, ...growth);
      expect(highest(skirt)).toBeGreaterThan(0.6);
      expect(highest(skirt)).toBeLessThanOrEqual(0.9);
      expect(Math.max(...skirt.map(({ x }) => Math.abs(x)))).toBeCloseTo(sizeX / 2);
      expect(Math.max(...skirt.map(({ z }) => Math.abs(z)))).toBeCloseTo(sizeZ / 2);
    }
  });

  it('has a clump about every 1.2 m', () => {
    const canes = painted(
      (world) => {
        addBambooHedge(world, { x: 0, z: 0, sizeX: 24, sizeZ: 1.6 });
      },
      PALETTE.bamboo,
      PALETTE.bambooOld,
    );
    // Twenty clumps of four and five culms in turn.
    expect(canes.length / 3 / 16).toBe(90);
  });

  it('looks the same every time, and different elsewhere or with another seed', () => {
    const at = (z: number, seed?: number): number[] =>
      shapeOf(
        build((world) => {
          const footprint = { x: 0, z, sizeX: 8, sizeZ: 1.4 };
          addBambooHedge(world, { ...footprint, ...(seed === undefined ? {} : { seed }) });
        }),
        0,
        z,
      );
    expect(alike(at(0), at(0))).toBe(true);
    expect(alike(at(6), at(0))).toBe(false);
    expect(alike(at(6, 3), at(0, 3))).toBe(true);
    expect(alike(at(0, 4), at(0, 3))).toBe(false);
  });
});

describe('areca palm', () => {
  const fronds = [PALETTE.palmLeaf, PALETTE.leafGreen, PALETTE.leafLight];

  it('blocks the way with its trunk only', () => {
    const { solids, bounds } = build((world) => {
      addArecaPalm(world, { x: 4, z: 9 });
    });
    expect(solids).toEqual([{ kind: 'cylinder', x: 4, z: 9, radius: 0.14, minY: 0, maxY: 5 }]);
    expect(bounds.max.y).toBeCloseTo(6.5, 1);
  });

  it.each([4.5, 6.5, 8])(
    'of %d m is slim, within budget, and keeps its fronds overhead',
    (height) => {
      const place: Place = (world) => {
        addArecaPalm(world, { x: 0, z: 0, height });
      };
      const palm = build(place);
      expect(palm.triangles).toBeGreaterThan(150);
      expect(palm.triangles).toBeLessThanOrEqual(280);
      expect(palm.bounds.max.y).toBeCloseTo(height, 1);
      expect(lowest(painted(place, ...fronds))).toBeGreaterThanOrEqual(2.6);
      // Fronds of about two meters around a trunk no thicker than an arm.
      expect(widest(painted(place, PALETTE.palmLeaf))).toBeGreaterThan(1.8);
      expect(widest(painted(place, PALETTE.arecaTrunk))).toBeLessThanOrEqual(0.1 + 1e-6);
      expect(colorsOf(palm)).toContain(keyOf(PALETTE.arecaNut));
    },
  );

  it('is never so short that its fronds come within reach', () => {
    const shape = (height: number): number[] =>
      shapeOf(
        build((world) => {
          addArecaPalm(world, { x: 0, z: 0, height });
        }),
      );
    expect(alike(shape(3), shape(4.5))).toBe(true);
    expect(alike(shape(5), shape(4.5))).toBe(false);
  });
});

describe('hedge', () => {
  it('blocks exactly its footprint, to its height', () => {
    const low = build((world) => {
      addHedge(world, { x: 3, z: -2, sizeX: 6, sizeZ: 0.5 });
    });
    expect(low.solids).toEqual([
      { kind: 'box', x: 3, z: -2, halfX: 3, halfZ: 0.25, yaw: 0, minY: 0, maxY: 1 },
    ]);
    const alongZ = build((world) => {
      addHedge(world, { x: 1, z: 1, sizeX: 0.6, sizeZ: 4, height: 0.8 });
    });
    expect(alongZ.solids).toEqual([
      { kind: 'box', x: 1, z: 1, halfX: 0.3, halfZ: 2, yaw: 0, minY: 0, maxY: 0.8 },
    ]);
  });

  it.each([0.5, 1, 3, 8, 20])('of %d m is uneven but never above its height', (length) => {
    for (const [sizeX, sizeZ] of [
      [length, 0.5],
      [0.5, length + 0.01],
    ] as const) {
      const place: Place = (world) => {
        addHedge(world, { x: 0, z: 0, sizeX, sizeZ });
      };
      const hedge = build(place);
      expect(hedge.triangles).toBeLessThanOrEqual(40 * length);
      const greens = painted(place, PALETTE.leafGreen, PALETTE.deepFoliage);
      expect(highest(greens)).toBeLessThanOrEqual(1);
      expect(highest(greens)).toBeGreaterThan(0.86);
      const tops = new Set(greens.filter(({ y }) => y > 0.85).map(({ y }) => y.toFixed(3)));
      expect(tops.size).toBeGreaterThan(2);
      // The leaves fill the footprint; only the flowers stand out of it, by a few centimeters.
      expect(Math.max(...greens.map(({ x }) => Math.abs(x)))).toBeCloseTo(sizeX / 2);
      expect(Math.max(...greens.map(({ z }) => Math.abs(z)))).toBeCloseTo(sizeZ / 2);
      expect(lipOf(hedge)).toBeLessThanOrEqual(0.08);
    }
  });

  it('flowers on both faces, unless told not to', () => {
    const footprint = { x: 0, z: 0, sizeX: 6, sizeZ: 0.5 };
    const place: Place = (world) => {
      addHedge(world, footprint);
    };
    const flowers = painted(place, PALETTE.hibiscus);
    expect(flowers.length / 3 / 8).toBe(12);
    expect(flowers.some(({ z }) => z > 0.25)).toBe(true);
    expect(flowers.some(({ z }) => z < -0.25)).toBe(true);
    expect(lowest(flowers)).toBeGreaterThan(0.2);

    const plain = build((world) => {
      addHedge(world, { ...footprint, flowers: false });
    });
    expect(colorsOf(plain)).toEqual(
      new Set([keyOf(PALETTE.leafGreen), keyOf(PALETTE.deepFoliage)]),
    );
    expect(plain.triangles).toBe(build(place).triangles - 96);
  });

  it('looks the same every time, and different elsewhere', () => {
    const at = (x: number): number[] =>
      shapeOf(
        build((world) => {
          addHedge(world, { x, z: 0, sizeX: 4, sizeZ: 0.5 });
        }),
        x,
      );
    expect(alike(at(0), at(0))).toBe(true);
    expect(alike(at(5), at(0))).toBe(false);
  });
});

describe('bamboo fence', () => {
  it('blocks exactly its footprint, to its height', () => {
    const fence = build((world) => {
      addBambooFence(world, { x: -4, z: 7, sizeX: 0.3, sizeZ: 5, height: 1.1 });
    });
    expect(fence.solids).toEqual([
      { kind: 'box', x: -4, z: 7, halfX: 0.15, halfZ: 2.5, yaw: 0, minY: 0, maxY: 1.1 },
    ]);
  });

  it.each([1, 2.5, 6, 12])('of %d m is a thin lattice between posts, within budget', (length) => {
    for (const alongX of [true, false]) {
      const [sizeX, sizeZ] = alongX ? [length, 0.3] : [0.3, length];
      const { triangles, vertices, bounds } = build((world) => {
        addBambooFence(world, { x: 0, z: 0, sizeX, sizeZ });
      });
      expect(triangles).toBeGreaterThan(30 * length);
      expect(triangles).toBeLessThanOrEqual(70 * length);
      expect(bounds.max.y).toBeCloseTo(1);
      expect(bounds.min.y).toBeCloseTo(0);

      const along = ({ x, z }: Vector3): number => (alongX ? x : z);
      const across = ({ x, z }: Vector3): number => (alongX ? z : x);
      // About a hand thick, in the middle of the footprint, and as long as it.
      expect(Math.max(...vertices.map((vertex) => Math.abs(across(vertex))))).toBeLessThan(0.06);
      expect(Math.max(...vertices.map(along))).toBeCloseTo(length / 2);
      expect(Math.min(...vertices.map(along))).toBeCloseTo(-length / 2);

      // Only the posts reach the top; none stands further than 1.3 m from the next.
      const posts = [...new Set(vertices.filter(({ y }) => y > 0.99).map(along))].sort(
        (a, b) => a - b,
      );
      const gaps = posts.slice(1).map((post, index) => post - (posts[index] ?? post));
      expect(Math.max(...gaps)).toBeLessThanOrEqual(1.3);
      // Between the rails the slats cross: some rise to the right, some to the left.
      const middle = surface({ vertices }).filter(({ y }) => y > 0.4 && y < 0.6);
      expect(middle.some((vertex) => across(vertex) > 0.02)).toBe(true);
      expect(middle.some((vertex) => across(vertex) < -0.02)).toBe(true);
    }
  });
});

describe('haystack', () => {
  const straw = [PALETTE.straw, PALETTE.strawShade];

  it.each([
    [1, 1.15, 2.6],
    [0.8, 0.92, 2.4],
    [1.3, 1.525, 3.38],
  ])('of scale %d blocks the way as a cylinder of radius %d', (scale, radius, top) => {
    const { solids } = build((world) => {
      addHaystack(world, { x: 6, z: -1, scale });
    });
    const [stack] = cylinders(solids);
    expect(solids).toHaveLength(1);
    expect(stack).toMatchObject({ x: 6, z: -1, minY: 0 });
    expect(stack?.radius).toBeCloseTo(radius);
    expect(stack?.maxY).toBeCloseTo(top);
  });

  it.each([0.8, 1, 1.3])('of scale %d is a rounded stack around a pole', (scale) => {
    const place: Place = (world) => {
      addHaystack(world, { x: 0, z: 0, scale });
    };
    const stack = build(place);
    expect(stack.triangles).toBeGreaterThan(120);
    expect(stack.triangles).toBeLessThanOrEqual(220);
    expect(stack.bounds.max.y).toBeCloseTo(3.1 * scale);
    expect(colorsOf(stack)).toEqual(
      new Set([keyOf(PALETTE.straw), keyOf(PALETTE.strawShade), keyOf(PALETTE.woodDark)]),
    );

    // Widest about a third of the way up, and never wider than 1.25 m at scale 1.
    const body = painted(place, ...straw).filter(({ y }) => y > FLAT);
    expect(widest(body)).toBeLessThanOrEqual(1.25 * scale + 1e-6);
    expect(widest(body)).toBeGreaterThan(1.12 * scale);
    const belt = body.filter((point) => Math.hypot(point.x, point.z) > 1.13 * scale);
    for (const { y } of belt) expect(y / (3.1 * scale)).toBeLessThan(0.62);
    expect(highest(body)).toBeCloseTo(2.85 * scale);

    // Loose straw lies flat at its foot.
    const wisps = painted(place, ...straw).filter(({ y }) => y <= FLAT);
    const loose = wisps.filter((point) => Math.hypot(point.x, point.z) > 1.25 * scale);
    expect(loose.length).toBeGreaterThan(6);
    expect(widest(loose)).toBeLessThanOrEqual(1.25 * scale + 0.35);
    expect(highest(loose)).toBeLessThanOrEqual(0.1);
  });

  it('has straw pulled out low on one side', () => {
    const body = painted(
      (world) => {
        addHaystack(world, { x: 0, z: 0 });
      },
      ...straw,
    );
    const foot = body.filter(({ y }) => y > 0.2 && y < 0.7).map(({ x, z }) => Math.hypot(x, z));
    expect(Math.min(...foot)).toBeLessThan(0.95);
    expect(Math.max(...foot)).toBeGreaterThan(1.1);
  });

  it('looks the same every time, and different elsewhere', () => {
    const at = (x: number): number[] =>
      shapeOf(
        build((world) => {
          addHaystack(world, { x, z: 0 });
        }),
        x,
      );
    expect(alike(at(0), at(0))).toBe(true);
    expect(alike(at(5), at(0))).toBe(false);
  });
});

describe('clay jar', () => {
  it.each([true, false])('with lid %s is a low jar to stand on', (lid) => {
    const jar = build((world) => {
      addClayJar(world, { x: 2, z: 3, lid });
    });
    expect(jar.solids).toEqual([
      { kind: 'cylinder', x: 2, z: 3, radius: 0.42, minY: 0, maxY: 0.9 },
    ]);
    expect(jar.triangles).toBeGreaterThan(60);
    expect(jar.triangles).toBeLessThanOrEqual(140);
    expect(widest(jar.vertices, 2, 3)).toBeCloseTo(0.42);
    expect(jar.bounds.max.y).toBeCloseTo(lid ? 0.975 : 0.85);
    expect(colorsOf(jar).has(keyOf(PALETTE.water))).toBe(!lid);
    expect(colorsOf(jar).has(keyOf(PALETTE.wood))).toBe(lid);
    expect(colorsOf(jar)).toContain(keyOf(PALETTE.clayJar));
  });
});

describe('drying tray', () => {
  it.each([
    ['rice', PALETTE.riceGold],
    ['chili', PALETTE.hibiscus],
    ['peanut', PALETTE.sunlitCream],
  ] as const)('of %s lies flat on the ground without collision', (load, color) => {
    const tray = build((world) => {
      addDryingTray(world, { x: 1, z: -2, yaw: 0.4, load });
    });
    expect(tray.solids).toEqual([]);
    expect(tray.triangles).toBeGreaterThan(40);
    expect(tray.triangles).toBeLessThanOrEqual(70);
    expect(tray.bounds.max.y).toBeCloseTo(FLAT);
    expect(tray.bounds.min.y).toBeCloseTo(0);
    expect(widest(tray.vertices, 1, -2)).toBeCloseTo(0.75);
    expect(colorsOf(tray)).toEqual(new Set([keyOf(PALETTE.bambooOld), keyOf(color)]));
    // The rim stays below the heap.
    const rim = painted((world) => {
      addDryingTray(world, { x: 0, z: 0, load });
    }, PALETTE.bambooOld);
    expect(highest(rim)).toBeLessThanOrEqual(0.1);
  });
});

describe('lotus pond', () => {
  const POND = { x: 0, z: 0, sizeX: 10, sizeZ: 8 };
  const stands = (world: CollisionWorld, x: number, z: number): boolean =>
    world.isCircleFree(x, z, BODY.radius, BODY.from, BODY.to);

  it('is a kerb to stand on around water that cannot be entered', () => {
    const pond = build((world) => {
      addLotusPond(world, { ...POND, x: 20, z: -10 });
    });
    const kerbs = boxes(pond.solids).filter(({ maxY }) => maxY < 1);
    const water = boxes(pond.solids).filter(({ maxY }) => maxY > 1);
    expect(pond.solids).toHaveLength(5);
    expect(kerbs.map(({ maxY }) => maxY)).toEqual([0.32, 0.32, 0.32, 0.32]);
    const sizes = kerbs.map(({ halfX, halfZ }) => [halfX, halfZ].map((half) => half.toFixed(3)));
    expect(sizes).toEqual([
      ['5.000', '0.150'],
      ['5.000', '0.150'],
      ['0.150', '3.700'],
      ['0.150', '3.700'],
    ]);
    expect(water).toHaveLength(1);
    expect(water[0]).toMatchObject({ x: 20, z: -10, minY: 0, maxY: 2.4 });
    expect(water[0]?.halfX).toBeCloseTo(5 - 0.47);
    expect(water[0]?.halfZ).toBeCloseTo(4 - 0.47);
    // Bricks under a stone coping, level with the solid.
    expect(pond.colors.get('brick')).toEqual(new Set([keyOf(PALETTE.white)]));
    expect(pond.colors.get('plaster')).toEqual(new Set([keyOf(PALETTE.stone)]));
    expect(pond.bounds.min.x).toBeCloseTo(15);
    expect(pond.bounds.max.z).toBeCloseTo(-6);
  });

  it('lets a player walk along the kerb but nowhere over the water', () => {
    const pond = build((world) => {
      addLotusPond(world, POND);
    });
    const world = new CollisionWorld(pond.solids, BOUNDS);
    const middle = POND_KERB / 2;
    for (let along = -4.8; along <= 4.8; along += 0.4) {
      for (const [x, z] of [
        [along, -4 + middle],
        [along, 4 - middle],
        [-5 + middle, along * 0.8],
        [5 - middle, along * 0.8],
      ] as const) {
        expect(stands(world, x, z), `kerb at ${String(x)}, ${String(z)}`).toBe(true);
        expect(world.groundHeight(x, z, BODY.radius, 0.5)).toBeCloseTo(0.32);
      }
    }
    for (let x = -4.69; x < 4.7; x += 0.2) {
      for (let z = -3.69; z < 3.7; z += 0.2) {
        expect(stands(world, x, z), `water at ${String(x)}, ${String(z)}`).toBe(false);
      }
    }
  });

  it.each([
    ['north', 0, -1],
    ['south', 0, 1],
    ['east', 1, 0],
    ['west', -1, 0],
  ] as const)('puts a jetty on the %s side', (jetty, outX, outZ) => {
    const pond = build((world) => {
      addLotusPond(world, { ...POND, jetty });
    });
    const world = new CollisionWorld(pond.solids, BOUNDS);
    /** A spot `along` the middle line of the jetty, measured inwards from the pond's outer edge. */
    const edge = Math.abs(outX) * 5 + Math.abs(outZ) * 4;
    const spot = (inwards: number, aside = 0): [number, number] => [
      outX * (edge - inwards) + Math.abs(outZ) * aside,
      outZ * (edge - inwards) + Math.abs(outX) * aside,
    ];

    // Five stretches of kerb, the deck, the step, and the water in three parts.
    expect(pond.solids).toHaveLength(10);
    const [deckX, deckZ] = spot(1.05);
    const deck = boxes(pond.solids).find(
      (box) => Math.abs(box.x - deckX) < 1e-6 && Math.abs(box.z - deckZ) < 1e-6,
    );
    expect(deck).toMatchObject({ minY: 0, maxY: 0.32 });
    expect(Math.min(deck?.halfX ?? 0, deck?.halfZ ?? 0)).toBeCloseTo(0.7);
    expect(Math.max(deck?.halfX ?? 0, deck?.halfZ ?? 0)).toBeCloseTo(1.05);
    const [stepX, stepZ] = spot(-0.15);
    expect(world.groundHeight(stepX, stepZ, 0.05, 0.3)).toBeCloseTo(0.16);

    // The deck can be walked from the step to its end; the water around it stays closed.
    for (let inwards = 0; inwards <= 1.75; inwards += 0.25) {
      const [x, z] = spot(inwards);
      expect(stands(world, x, z), `deck ${String(inwards)} m in`).toBe(true);
      expect(world.groundHeight(x, z, BODY.radius, 0.5)).toBeCloseTo(0.32);
    }
    for (const [inwards, aside] of [
      [2.2, 0],
      [3, 0],
      [1.2, 0.75],
      [1.2, -0.75],
      [0.5, 1.2],
      [2.1, 0.5],
    ] as const) {
      const [x, z] = spot(inwards, aside);
      expect(stands(world, x, z), `water ${String(inwards)} m in`).toBe(false);
    }
    // Wood from the step to the end of the deck, and nothing growing under or beside it.
    expect(pond.colors.get('wood')?.size).toBeGreaterThanOrEqual(2);
    const lotus = painted(
      (built) => {
        addLotusPond(built, { ...POND, jetty });
      },
      PALETTE.lotusLeaf,
      PALETTE.palmLeaf,
      PALETTE.lotusPink,
    );
    for (const { x, z } of lotus) {
      const inwards = edge - (x * outX + z * outZ);
      const aside = Math.abs(x * outZ) + Math.abs(z * outX);
      expect(inwards > 2.1 || aside > 0.7).toBe(true);
    }
    expect(lipOf(pond)).toBeLessThanOrEqual(LIP + 1e-4);
  });

  it('has no room for a jetty on a pond that is too small', () => {
    const tooSmall = (world: WorldBuilder): void => {
      addLotusPond(world, { x: 0, z: 0, sizeX: 6, sizeZ: 2.8, jetty: 'north' });
    };
    expect(() => build(tooSmall)).toThrow(RangeError);
    expect(() =>
      build((world) => {
        addLotusPond(world, { x: 0, z: 0, sizeX: 6, sizeZ: 2.8, jetty: 'east' });
      }),
    ).not.toThrow();
  });

  it('grows lotus and duckweed on the water, within budget', () => {
    for (const jetty of [undefined, 'south'] as const) {
      const place: Place = (world) => {
        addLotusPond(world, { ...POND, ...(jetty ? { jetty } : {}) });
      };
      const pond = build(place);
      expect(pond.triangles).toBeGreaterThan(350);
      expect(pond.triangles).toBeLessThanOrEqual(1000);
      for (const color of ['water', 'waterDeep', 'lotusLeaf', 'lotusPink', 'duckweed'] as const) {
        expect(colorsOf(pond), color).toContain(keyOf(PALETTE[color]));
      }
      // Leaves float on the water or stand up to 0.6 m above it; everything stays off the kerb.
      const leaves = painted(place, PALETTE.lotusLeaf, PALETTE.palmLeaf);
      expect(lowest(leaves)).toBeGreaterThanOrEqual(0.14 - 1e-6);
      expect(highest(leaves)).toBeLessThanOrEqual(0.14 + 0.6 + 1e-6);
      const growing = painted(place, PALETTE.lotusLeaf, PALETTE.palmLeaf, PALETTE.lotusPink);
      expect(Math.max(...growing.map(({ x }) => Math.abs(x)))).toBeLessThan(5 - POND_KERB);
      expect(Math.max(...growing.map(({ z }) => Math.abs(z)))).toBeLessThan(4 - POND_KERB);
      const flowers = painted(place, PALETTE.lotusPink);
      expect(lowest(flowers)).toBeGreaterThan(0.3);
      expect(highest(flowers)).toBeLessThan(1.2);
    }
  });

  it('grows more on a larger pond', () => {
    const lotus = (sizeX: number, sizeZ: number): number =>
      painted(
        (world) => {
          addLotusPond(world, { x: 0, z: 0, sizeX, sizeZ });
        },
        PALETTE.lotusLeaf,
        PALETTE.palmLeaf,
        PALETTE.lotusPink,
      ).length;
    expect(lotus(10, 8)).toBeGreaterThan(lotus(5, 4));
    expect(lotus(5, 4)).toBeGreaterThan(0);
  });

  it('looks the same every time, and different elsewhere or with another seed', () => {
    const at = (x: number, seed?: number): number[] =>
      shapeOf(
        build((world) => {
          addLotusPond(world, { ...POND, x, ...(seed === undefined ? {} : { seed }) });
        }),
        x,
      );
    expect(alike(at(0), at(0))).toBe(true);
    expect(alike(at(30), at(0))).toBe(false);
    expect(alike(at(30, 5), at(0, 5))).toBe(true);
    expect(alike(at(0, 6), at(0, 5))).toBe(false);
  });
});

describe('banyan', () => {
  const plain = build((world) => {
    addShadeTree(world, { x: 7, z: -4 });
  });
  const banyan = build((world) => {
    addShadeTree(world, { x: 7, z: -4, banyan: true });
  });
  const fromTrunk = ({ x, z }: Vector3): number => Math.hypot(x - 7, z + 4);

  it('is the shade tree with roots added, and blocks the way just the same', () => {
    expect(banyan.solids).toEqual(plain.solids);
    const extra = banyan.triangles - plain.triangles;
    expect(extra).toBeGreaterThan(100);
    expect(extra).toBeLessThanOrEqual(220);
    const unchanged = build((world) => {
      addShadeTree(world, { x: 7, z: -4, banyan: false });
    });
    expect(alike(shapeOf(unchanged), shapeOf(plain))).toBe(true);
  });

  it('hangs its aerial roots from the limbs to just above head height', () => {
    const below = (piece: Built): Vector3[] =>
      surface(piece).filter((point) => fromTrunk(point) > 0.8 && point.y > 0.6 && point.y < 3.9);
    expect(below(plain)).toEqual([]);
    const roots = below(banyan);
    expect(roots.length).toBeGreaterThan(100);
    expect(lowest(roots)).toBeGreaterThanOrEqual(2.3);
    expect(lowest(roots)).toBeLessThan(REACH + 0.4);
    // They hang on several sides of the trunk.
    const sides = new Set(roots.map(({ x, z }) => `${String(x > 7)}${String(z > -4)}`));
    expect(sides.size).toBeGreaterThanOrEqual(3);
  });

  it('grows its thick roots onto the trunk, inside what blocks the way', () => {
    const trunk = cylinders(banyan.solids)[1];
    const around = (piece: Built): number =>
      widest(
        surface(piece).filter(({ y }) => y > 0.7 && y < REACH),
        7,
        -4,
      );
    expect(around(banyan)).toBeGreaterThan(around(plain));
    expect(around(banyan)).toBeLessThanOrEqual((trunk?.radius ?? 0) + LIP);
  });
});
