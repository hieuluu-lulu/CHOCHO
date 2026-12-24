import { Vector3, type BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { addBrickKiln } from '../../src/game/world/kit/brickKiln';
import { addBrickStack, addHuskHeap } from '../../src/game/world/kit/brickYard';
import { createEarthWalls } from '../../src/game/world/kit/earthWalls';
import { loft } from '../../src/game/world/kit/loft';
import { addThatch } from '../../src/game/world/kit/thatch';
import { createWornWalls, mottle, weathers } from '../../src/game/world/weathering';
import { boxes, build, cylinders, largestLip, LIP } from './kitChecks';

interface Corner {
  readonly at: Vector3;
  readonly normal: Vector3;
  readonly tone: number;
}

function cornersOf(geometry: BufferGeometry): Corner[] {
  const [positions, normals] = [geometry.getAttribute('position'), geometry.getAttribute('normal')];
  const colors = geometry.hasAttribute('color') ? geometry.getAttribute('color') : null;
  return Array.from({ length: positions.count }, (_, corner) => ({
    at: new Vector3().fromBufferAttribute(positions, corner),
    normal: new Vector3().fromBufferAttribute(normals, corner),
    tone: colors ? (colors.getX(corner) + colors.getY(corner) + colors.getZ(corner)) / 3 : 1,
  }));
}

/** How much a closed surface holds: negative if its faces are wound to look inwards. */
function volumeOf(geometry: BufferGeometry): number {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const positions = flat.getAttribute('position');
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  let volume = 0;
  for (let corner = 0; corner < positions.count; corner += 3) {
    a.fromBufferAttribute(positions, corner);
    b.fromBufferAttribute(positions, corner + 1);
    c.fromBufferAttribute(positions, corner + 2);
    volume += a.dot(b.cross(c)) / 6;
  }
  return volume;
}

const mean = (corners: readonly Corner[]): number =>
  corners.reduce((sum, { tone }) => sum + tone, 0) / corners.length;

describe('skins', () => {
  it('are closed and look outwards, whichever way the body lies', () => {
    for (const end of [
      [0, 0, 2],
      [2, 0.4, 0],
      [-1, 0.3, -1.5],
    ] as const) {
      const [x, y, z] = end;
      const body = loft(
        [
          { at: [0, 0, 0], wide: 0, up: 0 },
          { at: [x * 0.3, y * 0.3, z * 0.3], wide: 0.5, up: 0.4 },
          { at: [x * 0.7, y * 0.7, z * 0.7], wide: 0.4, up: 0.4 },
          { at: [x, y, z], wide: 0, up: 0 },
        ],
        { sides: 12 },
      );
      expect(volumeOf(body)).toBeGreaterThan(0.5);
      for (const { normal } of cornersOf(body)) expect(normal.length()).toBeCloseTo(1);
    }
  });
});

describe('worn walls', () => {
  it('are as large as the plain box, and clean at the top, where a gable follows', () => {
    const walls = createWornWalls(6, 3, 4, true);
    walls.computeBoundingBox();
    expect(walls.boundingBox?.min.toArray()).toEqual([-3, -1.5, -2]);
    expect(walls.boundingBox?.max.toArray()).toEqual([3, 1.5, 2]);
    for (const { at, tone } of cornersOf(walls)) if (at.y > 1.49) expect(tone).toBeCloseTo(1);
  });

  it('are damp at the foot only where they stand on the ground', () => {
    const foot = (onGround: boolean): number =>
      mean(cornersOf(createWornWalls(6, 3, 4, onGround)).filter(({ at }) => at.y < -1.4));
    expect(foot(true)).toBeLessThan(0.7);
    expect(foot(false)).toBeGreaterThan(0.85);
  });

  it('are only for what is as high as a wall', () => {
    expect(weathers(6, 3, 0.2)).toBe(true);
    expect(weathers(6, 0.4, 4)).toBe(false);
    expect(weathers(0.3, 3, 0.3)).toBe(false);
  });

  it('are blotched smoothly, the same every time', () => {
    for (let step = 0; step < 200; step += 1) {
      const [x, y] = [step * 0.37 - 20, step * 0.21 - 9];
      const value = mottle(x, y);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(1);
      expect(mottle(x, y)).toBe(value);
      expect(Math.abs(mottle(x + 0.01, y) - value)).toBeLessThan(0.03);
    }
  });
});

describe('walls of earth', () => {
  it('stay within their size but for the plinth, look outwards and are dark at the foot', () => {
    const walls = createEarthWalls(3.2, 2.4, 2.6);
    const corners = cornersOf(walls);
    for (const { at, normal } of corners) {
      const out = Math.max(Math.abs(at.x) - 1.6, Math.abs(at.z) - 1.3);
      expect(out).toBeLessThanOrEqual(at.y < 0.21 ? 0.04 : 1e-6);
      expect(normal.x * at.x + normal.z * at.z).toBeGreaterThan(0);
    }
    expect(mean(corners.filter(({ at }) => at.y < 0.1))).toBeLessThan(
      mean(corners.filter(({ at }) => at.y > 1)) * 0.7,
    );
  });
});

describe('thatch', () => {
  const PLAN = { minX: -2, maxX: 2, halfZ: 1.6, rise: 1.1, ridge: [-1, 1] } as const;

  it('returns the height of its ridge and hangs no lower over the eaves than it is told', () => {
    for (const hang of [0.04, 0.2]) {
      let top = 0;
      const roof = build((world) => {
        world.place({}, (prop) => {
          top = addThatch(prop, PLAN, { y: 3 }, { hang });
        });
      });
      expect(top).toBeGreaterThan(PLAN.rise);
      expect(roof.bounds.max.y).toBeLessThan(3 + top + 0.15);
      expect(roof.bounds.min.y).toBeGreaterThan(3 - hang - 0.03);
      expect(roof.bounds.min.y).toBeLessThan(3);
      expect(roof.bounds.max.x).toBeLessThan(PLAN.maxX + 0.25);
      expect(roof.bounds.max.z).toBeLessThan(PLAN.halfZ + 0.25);
    }
  });
});

describe('brick yard', () => {
  it('has a kiln that nobody gets into, covered by its solids', () => {
    const kiln = build((world) => {
      addBrickKiln(world, { x: 3, z: -2, yaw: 0.6 });
    });
    expect(cylinders(kiln.solids)[0]).toMatchObject({ radius: 3.2, minY: 0, maxY: 6.4 });
    expect(boxes(kiln.solids)).toHaveLength(1);
    expect(largestLip(kiln)).toBeLessThanOrEqual(LIP + 1e-4);
    expect(kiln.bounds.min.y).toBeGreaterThanOrEqual(-0.01);
    expect(kiln.triangles).toBeLessThanOrEqual(2600);
  });

  it('is black round the smoke hole and mossy at the foot', () => {
    const { colors } = build((world) => {
      addBrickKiln(world, {});
    });
    const tones = [...(colors.get('brick') ?? [])].map((key) => key.split(',').map(Number));
    expect(tones.some(([r = 1, g = 1, b = 1]) => Math.max(r, g, b) < 0.35)).toBe(true);
    expect(tones.some(([r = 1, g = 0]) => g > r * 1.5)).toBe(true);
  });

  it.each([
    ['low', false, 0.95],
    ['tall', true, 2.45],
  ] as const)('has %s stacks, loose bricks on top', (_name, tall, height) => {
    const stack = build((world) => {
      addBrickStack(world, { x: 1, z: 2, tall });
    });
    expect(stack.solids).toHaveLength(1);
    expect(stack.solids[0]?.maxY).toBe(height);
    expect(largestLip(stack)).toBeLessThanOrEqual(LIP + 1e-4);
    expect(stack.bounds.max.y).toBeLessThanOrEqual(height + LIP);
    expect(stack.bounds.max.y).toBeGreaterThan(height + 0.05);
  });

  it('has heaps of husks that are in nobody’s way', () => {
    const heap = build((world) => {
      addHuskHeap(world, { radius: 1.6 });
    });
    expect(heap.solids).toEqual([]);
    expect(heap.bounds.max.y).toBeLessThan(0.9);
    expect(heap.bounds.max.x).toBeLessThan(2.1);
  });
});
