import { Box3, BoxGeometry, BufferAttribute, Color, IcosahedronGeometry, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { bakeShapes, reachOf, takenOut, type PlacedShape } from '../../src/game/world/bakeShapes';
import { coverOf } from '../../src/game/world/terrain/coverOf';
import { ellipsoid, icosahedron } from '../../src/utils/ellipsoid';
import { cornersOf } from './cornersOf';

const placed = (extra: Partial<PlacedShape> = {}): PlacedShape => ({
  geometry: new BoxGeometry(1, 2, 3),
  color: '#c08040',
  scale: null,
  x: 0,
  y: 5,
  z: 0,
  yaw: 0,
  blank: false,
  ...extra,
});

/** Where the corners of a geometry are, in the order in which they are drawn. */
function spots(geometry: Parameters<typeof cornersOf>[0], name = 'position'): Vector3[] {
  const attribute = geometry.getAttribute(name) as BufferAttribute;
  return cornersOf(geometry).map((at) => new Vector3().fromBufferAttribute(attribute, at));
}

describe('bakeShapes', () => {
  it('puts every shape where it goes: stretched, turned and moved', () => {
    const shape = placed({ scale: [2, 1, 0.5], x: 10, z: -4, yaw: 0.7 });
    const [baked] = bakeShapes([{ shapes: [shape], onSheet: true }]).groups;
    if (!baked) throw new Error('Nothing baked');
    const expected = shape.geometry.clone().scale(2, 1, 0.5).rotateY(0.7).translate(10, 5, -4);
    const [is, should] = [spots(baked), spots(expected)];
    expect(is).toHaveLength(should.length);
    is.forEach((spot, at) => {
      expect(spot.distanceTo(should[at] ?? new Vector3())).toBeLessThan(1e-5);
    });
    const [ways, right] = [spots(baked, 'normal'), spots(expected, 'normal')];
    ways.forEach((way, at) => {
      expect(way.angleTo(right[at] ?? new Vector3())).toBeLessThan(0.02);
    });
    const tones = spots(baked, 'color');
    const color = new Color('#c08040');
    expect(tones[0]?.x).toBeCloseTo(color.r, 4);
    expect(tones[0]?.z).toBeCloseTo(color.b, 4);
    expect(baked.boundingBox?.containsPoint(new Vector3(10, 5, -4))).toBe(true);
  });

  it('gives each group a part of one set of numbers, and all of them to the shadow', () => {
    const [wall, leaf, nothing] = [placed(), placed({ x: 9 }), []];
    const { groups, whole } = bakeShapes([
      { shapes: [leaf, leaf], onSheet: true },
      { shapes: [wall], onSheet: false },
      { shapes: nothing, onSheet: false },
    ]);
    const [leaves, walls, none] = groups;
    if (!leaves || !walls) throw new Error('Nothing baked');
    expect(none).toBeNull();
    expect(leaves.getAttribute('position')).toBe(walls.getAttribute('position'));
    expect(leaves.index).toBe(whole.index);
    expect([leaves, walls, whole].map((shape) => cornersOf(shape).length)).toEqual([72, 36, 108]);
    expect(spots(walls).every(({ x }) => Math.abs(x) < 1)).toBe(true);
    expect(spots(leaves).every(({ x }) => x > 8)).toBe(true);
    // What repeats over a wall is told in full, also far beyond 1.
    expect(walls.getAttribute('uv').itemSize).toBe(2);
    expect(leaves.getAttribute('uv').normalized).toBe(true);
  });

  it('keeps what is brighter than white', () => {
    const geometry = new BoxGeometry();
    const count = geometry.getAttribute('position').count;
    geometry.setAttribute('color', new BufferAttribute(new Float32Array(count * 3).fill(1.2), 3));
    const [baked] = bakeShapes([
      { shapes: [placed({ geometry, color: '#ffffff' })], onSheet: true },
    ]).groups;
    if (!baked) throw new Error('Nothing baked');
    expect(spots(baked, 'color')[0]?.x).toBeCloseTo(1.2);
  });

  it('takes a part out of it in numbers of its own', () => {
    const { groups } = bakeShapes([
      { shapes: [placed({ x: -9 })], onSheet: true },
      { shapes: [placed({ x: 9 })], onSheet: true },
    ]);
    const second = groups[1];
    if (!second) throw new Error('Nothing baked');
    const own = takenOut(second);
    expect(own.getAttribute('position').count).toBe(36);
    expect(spots(own)).toEqual(spots(second));
  });

  it('knows how far a shape reaches before it is baked', () => {
    for (const yaw of [0, 0.4, 2, -1.2]) {
      const shape = placed({ scale: [2, 1, 0.5], x: 3, z: -2, yaw });
      const [baked] = bakeShapes([{ shapes: [shape], onSheet: true }]).groups;
      const reach = reachOf(shape, new Box3()).expandByScalar(1e-4);
      expect(baked?.boundingBox && reach.containsBox(baked.boundingBox)).toBe(true);
    }
  });
});

describe('ellipsoid', () => {
  it('is a ball of triangles stretched, for less work', () => {
    const [quick, slow] = [ellipsoid(1, 2, 0.5, 2), new IcosahedronGeometry(1, 2).scale(1, 2, 0.5)];
    for (const name of ['position', 'normal', 'uv']) {
      const [is, should] = [quick.getAttribute(name), slow.getAttribute(name)];
      expect(is.count).toBe(should.count);
      for (let at = 0; at < is.count; at += 1)
        for (let item = 0; item < is.itemSize; item += 1)
          expect(is.getComponent(at, item)).toBeCloseTo(should.getComponent(at, item), 5);
    }
  });

  it('gives everybody numbers of their own', () => {
    const [one, other] = [icosahedron(0.3), icosahedron(0.3)];
    one.translate(5, 0, 0);
    one.getAttribute('uv').setXY(0, 9, 9);
    expect(other.getAttribute('position').getX(0)).toBeLessThan(1);
    expect(other.getAttribute('uv').getX(0)).not.toBe(9);
  });
});

describe('coverOf', () => {
  it('says the same as looking at every rectangle', () => {
    const rectangles = [
      { minX: -30, maxX: -3.5, minZ: -2, maxZ: 40 },
      { minX: 8, maxX: 16, minZ: 8, maxZ: 16 },
      { minX: 12, maxX: 90, minZ: -8, maxZ: 9 },
    ];
    const covered = coverOf(rectangles);
    for (let x = -40; x <= 100; x += 0.5)
      for (let z = -20; z <= 50; z += 0.5) {
        const inOne = rectangles.some(
          ({ minX, maxX, minZ, maxZ }) => x >= minX && x <= maxX && z >= minZ && z <= maxZ,
        );
        if (covered(x, z) !== inOne) expect([x, z, covered(x, z)]).toEqual([x, z, inOne]);
      }
    expect(covered(16, 16)).toBe(true);
  });
});
